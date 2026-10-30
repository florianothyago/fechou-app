import { describe, expect, it, vi } from 'vitest'
import { ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'
import {
  canReverseMovement,
  decodeMovementsCursor,
  encodeMovementsCursor,
  parseMovementsQuery,
} from '@/modules/financeiro/domain/FinancialPolicy'
import { FinanceiroUseCases } from '@/modules/financeiro/application/use-cases/FinanceiroUseCases'
import { PrismaFinanceiroRepository } from '@/modules/financeiro/infrastructure/PrismaFinanceiroRepository'
import type { IFinanceiroRepository } from '@/modules/financeiro/application/ports/IFinanceiroRepository'

describe('FIN-E: Movimentações financeiras paginadas e elegibilidade de estorno', () => {
  it('normaliza limit padrão 50, rejeita valores fora de 1..100 e valida cursor/datas ISO', () => {
    const defaults = parseMovementsQuery({})
    expect(defaults.limit).toBe(50)
    expect(defaults.cursor).toBeNull()
    expect(defaults.from).toBeNull()
    expect(defaults.to).toBeNull()

    const cursor = encodeMovementsCursor({
      createdAtIso: '2026-10-27T12:00:00.000Z',
      id: 'lanc-001',
    })
    expect(decodeMovementsCursor(cursor)).toEqual({
      createdAtIso: '2026-10-27T12:00:00.000Z',
      id: 'lanc-001',
    })

    const parsed = parseMovementsQuery({
      limit: '25',
      cursor,
      from: '2026-10-01T00:00:00.000Z',
      to: '2026-10-31T23:59:59.999Z',
    })
    expect(parsed.limit).toBe(25)
    expect(parsed.cursor?.id).toBe('lanc-001')
    expect(parsed.from?.toISOString()).toBe('2026-10-01T00:00:00.000Z')
    expect(parsed.to?.toISOString()).toBe('2026-10-31T23:59:59.999Z')

    expect(() => parseMovementsQuery({ limit: '0' })).toThrow(ValidationError)
    expect(() => parseMovementsQuery({ limit: '101' })).toThrow(ValidationError)
    expect(() => parseMovementsQuery({ cursor: 'cursor-invalido' })).toThrow(ValidationError)
    expect(() =>
      parseMovementsQuery({
        from: '2026-10-10T00:00:00.000Z',
        to: '2026-10-01T00:00:00.000Z',
      }),
    ).toThrow(ValidationError)
  })

  it('calcula canReverse negando lançamentos já estornados, estornos ou comissões sem saldo disponível', () => {
    expect(
      canReverseMovement({
        tipoMovimento: 'receita',
        valor: 100,
        profissionalId: null,
        estornoDeId: null,
        hasReversal: true,
        currentProfessionalBalance: null,
      }),
    ).toBe(false)

    expect(
      canReverseMovement({
        tipoMovimento: 'estorno',
        valor: 100,
        profissionalId: null,
        estornoDeId: 'orig-1',
        hasReversal: false,
        currentProfessionalBalance: null,
      }),
    ).toBe(false)

    // Comissão profissional no ledger tem valor negativo (-150); estornar reduz saldoAPagar em 150
    expect(
      canReverseMovement({
        tipoMovimento: 'comissao_profissional',
        valor: -150,
        profissionalId: 'prof-1',
        estornoDeId: null,
        hasReversal: false,
        currentProfessionalBalance: 80,
      }),
    ).toBe(false)

    expect(
      canReverseMovement({
        tipoMovimento: 'comissao_profissional',
        valor: -150,
        profissionalId: 'prof-1',
        estornoDeId: null,
        hasReversal: false,
        currentProfessionalBalance: 150,
      }),
    ).toBe(true)

    // Pagamento profissional tem valor negativo (-90), mas delta = -valor = +90 (restaura saldo)
    expect(
      canReverseMovement({
        tipoMovimento: 'pagamento_profissional',
        valor: -90,
        profissionalId: 'prof-1',
        estornoDeId: null,
        hasReversal: false,
        currentProfessionalBalance: 0,
      }),
    ).toBe(true)
  })

  it('exige papel gestor no caso de uso movimentos', async () => {
    const repo = {
      movimentos: vi.fn(),
    } as unknown as IFinanceiroRepository
    const useCases = new FinanceiroUseCases(repo)

    await expect(
      useCases.movimentos(
        {
          userId: 'user-prof',
          salonId: 'salon-1',
          role: 'profissional',
          profissionalId: 'prof-1',
        },
        {},
      ),
    ).rejects.toThrow(ForbiddenError)
    expect(repo.movimentos).not.toHaveBeenCalled()
  })

  it('pagina de forma estável por (createdAt DESC, id DESC) com isolamento por salonId e cálculo de canReverse', async () => {
    const allRows = [
      {
        id: 'lanc-3',
        salonId: 'salon-1',
        agendamentoId: 'ag-1',
        createdAt: new Date('2026-10-27T15:00:00.000Z'),
        tipoMovimento: 'comissao_profissional',
        valor: -120,
        descricao: 'Crédito de comissão e gorjeta',
        profissionalId: 'prof-1',
        estornoDeId: null,
        estorno: null,
      },
      {
        id: 'lanc-2',
        salonId: 'salon-1',
        agendamentoId: null,
        createdAt: new Date('2026-10-27T15:00:00.000Z'),
        tipoMovimento: 'pagamento_profissional',
        valor: -80,
        descricao: 'Repasse: Ana',
        profissionalId: 'prof-1',
        estornoDeId: null,
        estorno: null,
      },
      {
        id: 'lanc-1',
        salonId: 'salon-1',
        agendamentoId: 'ag-0',
        createdAt: new Date('2026-10-27T14:00:00.000Z'),
        tipoMovimento: 'receita',
        valor: 50,
        descricao: 'Fechamento já estornado',
        profissionalId: null,
        estornoDeId: null,
        estorno: { id: 'lanc-estorno-1' },
      },
    ]

    const client = {
      usuario: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'gestor-1',
          salonId: 'salon-1',
          papel: 'gestor',
          profissionalId: null,
          profissional: null,
        }),
      },
      saldoProfissional: {
        findMany: vi.fn().mockResolvedValue([
          { profissionalId: 'prof-1', saldoAPagar: 40 },
        ]),
      },
      ledger: {
        findMany: vi.fn().mockImplementation((args: Record<string, unknown>) => {
          const take = typeof args.take === 'number' ? args.take : 51
          const where = args.where as { OR?: Array<{ id?: { lt: string } }> }
          if (where?.OR) {
            return Promise.resolve(allRows.slice(2, 2 + take))
          }
          return Promise.resolve(allRows.slice(0, take))
        }),
      },
    }

    const repo = new PrismaFinanceiroRepository(client as never)
    const ctx = {
      userId: 'gestor-1',
      salonId: 'salon-1',
      role: 'gestor' as const,
      profissionalId: null,
    }

    const page1 = await repo.movimentos(ctx, { limit: '2', profissionalId:'prof-1' })
    expect(client.ledger.findMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({salonId:'salon-1',profissionalId:'prof-1'})}))
    expect(page1.unit).toBe('BRL')
    expect(page1.items).toHaveLength(2)
    expect(page1.items[0]).toMatchObject({
      id: 'lanc-3',
      kind: 'comissao_profissional',
      amount: -120,
      profissionalId: 'prof-1',
      agendamentoId: 'ag-1',
      reversed: false,
      // Current balance is 40, reversing -120 commission requires 120 balance -> false
      canReverse: false,
    })
    expect(page1.items[1]).toMatchObject({
      id: 'lanc-2',
      kind: 'pagamento_profissional',
      amount: -80,
      reversed: false,
      // Reversing a payout restores +80 to balance -> true
      canReverse: true,
    })
    expect(page1.nextCursor).toBeTruthy()

    const page2 = await repo.movimentos(ctx, {
      limit: '2',
      cursor: page1.nextCursor ?? undefined,
    })
    expect(page2.items).toHaveLength(1)
    expect(page2.items[0]).toMatchObject({
      id: 'lanc-1',
      reversed: true,
      canReverse: false,
    })
    expect(page2.nextCursor).toBeNull()
  })
})
