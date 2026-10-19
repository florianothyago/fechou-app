import { Prisma } from '@prisma/client'
import { describe, expect, it, vi } from 'vitest'
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  InProcessDomainEventBus,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  denormalizeResult,
  errorToHttpResponse,
  extractTenantContext,
  formatDataAgendamento,
  formatHoraAgendamento,
  getDayBoundsUTC,
  getMonthBoundsUTC,
  minutosDoDia,
  normalizeArgs,
  parseCivilDate,
  parseLocalDateTime,
  requireRole,
  withSerializableTx,
} from '@/shared'

describe('WP-001 — Fundação Técnica src/shared/ (Critérios de Aceite & Casos de Borda EC-WP1-01..06)', () => {
  describe('withSerializableTx (AC-WP1-01 & EC-WP1-01..03)', () => {
    it('AC-WP1-01: sempre invoca $transaction com IsolationLevel.Serializable por padrão', async () => {
      const txSpy = vi.fn().mockImplementation(async (fn, options) => {
        expect(options).toEqual({
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        })
        return fn({ mockTx: true })
      })

      const result = await withSerializableTx({ $transaction: txSpy }, async () => 'ok')
      expect(result).toBe('ok')
      expect(txSpy).toHaveBeenCalledTimes(1)
    })

    it('EC-WP1-01: faz retry automático em conflito de serialização P2034 / 40001 e sucede na 3ª tentativa', async () => {
      let attempts = 0
      const fakeClient = {
        async $transaction<R>(fn: (tx: unknown) => Promise<R>) {
          attempts += 1
          if (attempts === 1) {
            const err = new Error('Transaction failed due to a write conflict') as Error & { code: string }
            err.code = 'P2034'
            throw err
          }
          if (attempts === 2) {
            throw new Error('ERROR: could not serialize access due to concurrent update (SQLSTATE 40001)')
          }
          return fn({})
        },
      }

      const res = await withSerializableTx(fakeClient, async () => 'sucesso-3a-tentativa', {
        maxAttempts: 3,
        baseDelayMs: 0,
      })

      expect(res).toBe('sucesso-3a-tentativa')
      expect(attempts).toBe(3)
    })

    it('EC-WP1-02: propaga o erro P2034 após esgotar maxAttempts', async () => {
      let attempts = 0
      const fakeClient = {
        async $transaction(): Promise<never> {
          attempts += 1
          const err = new Error('Serialization conflict') as Error & { code: string }
          err.code = 'P2034'
          throw err
        },
      }

      await expect(
        withSerializableTx(fakeClient, async () => 'nunca', {
          maxAttempts: 3,
          baseDelayMs: 0,
        }),
      ).rejects.toThrow('Serialization conflict')
      expect(attempts).toBe(3)
    })

    it('EC-WP1-03: aborta imediatamente na 1ª tentativa (sem retry) quando erro é de domínio (ValidationError / ConflictError)', async () => {
      let attempts = 0
      const fakeClient = {
        async $transaction<R>(fn: (tx: unknown) => Promise<R>) {
          attempts += 1
          return fn({})
        },
      }

      await expect(
        withSerializableTx(
          fakeClient,
          async () => {
            throw new ConflictError('Horário já ocupado')
          },
          { maxAttempts: 3, baseDelayMs: 0 },
        ),
      ).rejects.toBeInstanceOf(ConflictError)

      expect(attempts).toBe(1)
    })
  })

  describe('civil-time / agenda-time (AC-WP1-02 & EC-WP1-04)', () => {
    it('AC-WP1-02: getDayBoundsUTC retorna intervalo semiaberto exato em UTC wall-clock', () => {
      const { start, end } = getDayBoundsUTC('2026-10-19')
      expect(start.toISOString()).toBe('2026-10-19T00:00:00.000Z')
      expect(end.toISOString()).toBe('2026-10-20T00:00:00.000Z')
    })

    it('EC-WP1-04: getMonthBoundsUTC trata virada de dezembro->janeiro e anos bissextos sem erro de fuso', () => {
      const dec = getMonthBoundsUTC(2026, 12)
      expect(dec.start.toISOString()).toBe('2026-12-01T00:00:00.000Z')
      expect(dec.end.toISOString()).toBe('2027-01-01T00:00:00.000Z')

      const leapDay = getDayBoundsUTC('2024-02-29')
      expect(leapDay.start.toISOString()).toBe('2024-02-29T00:00:00.000Z')
      expect(leapDay.end.toISOString()).toBe('2024-03-01T00:00:00.000Z')

      expect(() => parseCivilDate('2026-02-29')).toThrow(ValidationError)
      expect(() => parseCivilDate('2026-13-01')).toThrow(ValidationError)
      expect(() => getMonthBoundsUTC(2026, 0)).toThrow(ValidationError)
      expect(() => getMonthBoundsUTC(2026, 13)).toThrow(ValidationError)
    })

    it('parseLocalDateTime preserva hora/minuto de parede em UTC e rejeita horas inválidas', () => {
      const dt = parseLocalDateTime('2026-10-19T14:30')
      expect(dt.toISOString()).toBe('2026-10-19T14:30:00.000Z')
      expect(formatDataAgendamento(dt)).toBe('2026-10-19')
      expect(formatHoraAgendamento(dt)).toBe('14:30')
      expect(minutosDoDia(dt)).toBe(14 * 60 + 30)

      expect(() => parseLocalDateTime('2026-10-19T25:00')).toThrow(ValidationError)
    })
  })

  describe('domain-errors & errorToHttpResponse (AC-WP1-03)', () => {
    it('AC-WP1-03: mapeia toda a hierarquia DomainError para seus status HTTP exatos e oculta detalhes em 500', async () => {
      const cases: Array<[DomainError, number, string]> = [
        [new ValidationError('Campo inválido'), 400, 'VALIDATION_ERROR'],
        [new UnauthorizedError('Sem token'), 401, 'UNAUTHORIZED'],
        [new ForbiddenError('Outro salão'), 403, 'FORBIDDEN'],
        [new NotFoundError('Agendamento não achado'), 404, 'NOT_FOUND'],
        [new ConflictError('Slot ocupado'), 409, 'CONFLICT'],
      ]

      for (const [err, expectedStatus, expectedCode] of cases) {
        const res = errorToHttpResponse(err)
        expect(res.status).toBe(expectedStatus)
        const body = await res.json()
        expect(body).toEqual({ error: err.message, code: expectedCode })
      }

      const unknownRes = errorToHttpResponse(new Error('DB connection string leaked'), 'Falha interna segura')
      expect(unknownRes.status).toBe(500)
      expect(await unknownRes.json()).toEqual({
        error: 'Falha interna segura',
        code: 'INTERNAL_SERVER_ERROR',
      })
    })
  })

  describe('extractTenantContext & requireRole (AC-WP1-04 & EC-WP1-05)', () => {
    function makeReq(headersRecord: Record<string, string>) {
      return {
        headers: {
          get(name: string) {
            return headersRecord[name.toLowerCase()] ?? null
          },
        },
      }
    }

    it('AC-WP1-04: extrai contexto completo para gestor e profissional', () => {
      const gestorCtx = extractTenantContext(
        makeReq({
          'x-salon-id': 'salon-1',
          'x-user-id': 'user-1',
          'x-user-role': 'gestor',
        }),
      )
      expect(gestorCtx).toEqual({
        salonId: 'salon-1',
        userId: 'user-1',
        role: 'gestor',
        profissionalId: null,
      })

      const profCtx = extractTenantContext(
        makeReq({
          'x-salon-id': 'salon-1',
          'x-user-id': 'user-2',
          'x-user-role': 'profissional',
          'x-profissional-id': 'prof-99',
        }),
      )
      expect(profCtx.profissionalId).toBe('prof-99')
    })

    it('EC-WP1-05: bloqueia headers ausentes (401), profissional sem profissionalId (403) e violação de papel em requireRole (403)', () => {
      expect(() => extractTenantContext(makeReq({}))).toThrow(UnauthorizedError)
      expect(() =>
        extractTenantContext(
          makeReq({
            'x-salon-id': 'salon-1',
            'x-user-id': 'user-2',
            'x-user-role': 'profissional',
          }),
        ),
      ).toThrow(ForbiddenError)

      const profCtx = extractTenantContext(
        makeReq({
          'x-salon-id': 'salon-1',
          'x-user-id': 'user-2',
          'x-user-role': 'profissional',
          'x-profissional-id': 'prof-99',
        }),
      )
      expect(() => requireRole(profCtx, ['gestor'])).toThrow(ForbiddenError)
    })
  })

  describe('InProcessDomainEventBus (EC-WP1-06) & Money Adapter', () => {
    it('EC-WP1-06: isola falha de um listener sem impedir a entrega aos demais nem mutar o payload', async () => {
      const bus = new InProcessDomainEventBus()
      const received: string[] = []

      bus.subscribe('agendamento.criado', async () => {
        throw new Error('Webhook listener offline')
      })

      bus.subscribe('agendamento.criado', async (payload) => {
        received.push(payload.agendamentoId)
      })

      const outcome = await bus.publish('agendamento.criado', {
        salonId: 'salon-1',
        agendamentoId: 'ag-100',
        clienteId: 'cli-1',
        profissionalId: 'prof-1',
        servicoId: 'srv-1',
        dataHoraIso: '2026-10-19T14:00:00.000Z',
        valorEstimado: 150,
      })

      expect(outcome.delivered).toBe(1)
      expect(outcome.errors).toHaveLength(1)
      expect(received).toEqual(['ag-100'])
    })

    it('converte valores monetários e percentuais entre float e centavos/basis points', () => {
      const normalized = normalizeArgs({ data: { valorTotal: 150.5, valorGorjeta: 25, percentualC: 60 } })
      expect(normalized).toEqual({ data: { valorTotal: 15050, valorGorjeta: 2500, percentualC: 6000 } })

      const denormalized = denormalizeResult({ valorTotal: 15050, valorGorjeta: 2500, percentualC: 6000 })
      expect(denormalized).toEqual({ valorTotal: 150.5, valorGorjeta: 25, percentualC: 60 })
    })
  })
})
