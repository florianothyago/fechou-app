/**
 * TDD — Testes da API POST /api/saldos/pagar
 * Garante que repasse manual nao usa agendamento fake no ledger.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/saldos/pagar/route'

const mockSaldoFindFirst = vi.fn()
const mockSaldoUpdate = vi.fn()
const mockSaldoUpdateMany = vi.fn()
const mockLedgerCreate = vi.fn()
const mockUsuarioFindUnique = vi.fn(async ({ where }: { where: { id: string; salonId: string } }) => ({ id: where.id, salonId: where.salonId, papel: 'gestor', profissionalId: null, profissional: null }))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: (...args: unknown[]) => mockUsuarioFindUnique(...args as [{ where: { id: string; salonId: string } }]) },
    saldoProfissional: {
      findFirst: (...args: unknown[]) => mockSaldoFindFirst(...args),
      update: (...args: unknown[]) => mockSaldoUpdate(...args),
      updateMany: (...args: unknown[]) => mockSaldoUpdateMany(...args),
    },
    ledger: {
      create: (...args: unknown[]) => mockLedgerCreate(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        usuario: { findUnique: (...args: unknown[]) => mockUsuarioFindUnique(...args as [{ where: { id: string; salonId: string } }]) },
        idempotentOperation: {findUnique:vi.fn().mockResolvedValue(null),create:vi.fn(),update:vi.fn()},
        domainEventOutbox: {create: vi.fn().mockResolvedValue({})},
        profissional:{findFirst:vi.fn().mockResolvedValue({id:'prof-1',salonId:'salon-1'})},
        saldoProfissional: {
          update: (...args: unknown[]) => mockSaldoUpdate(...args),
          updateMany: (...args: unknown[]) => mockSaldoUpdateMany(...args),
          findFirst: (...args: unknown[]) => mockSaldoFindFirst(...args),
        },
        ledger: {
          create: (...args: unknown[]) => mockLedgerCreate(...args),
        },
      }
      return fn(tx)
    },
  },
}))

function makeRequest(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const authHeaders: Record<string, string> = headers['x-salon-id']
    ? { 'x-user-id': 'user-gestor-1', 'x-user-role': 'gestor', ...headers }
    : headers
  return new Request('http://localhost:3000/api/saldos/pagar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(body),
  })
}

describe('POST /api/saldos/pagar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSaldoFindFirst.mockResolvedValue({
      profissionalId: 'prof-1',
      salonId: 'salon-1',
      saldoAPagar: 60,
      profissional: { nome: 'Joana' },
      salon: { id: 'salon-1' },
    })
    mockSaldoUpdateMany.mockResolvedValue({ count: 1 })
    mockLedgerCreate.mockResolvedValue({ id: 'ledger-1' })
  })

  it('401 se nao houver salonId', async () => {
    const res = await POST(makeRequest({ profissionalId: 'prof-1', valor: 40 }))

    expect(res.status).toBe(401)
    expect(mockSaldoFindFirst).not.toHaveBeenCalled()
  })

  it('400 se valor exceder saldo disponivel na pre-checagem', async () => {
    mockSaldoFindFirst.mockResolvedValueOnce({
      profissionalId: 'prof-1',
      salonId: 'salon-1',
      saldoAPagar: 100,
      profissional: { nome: 'Joana' },
      salon: { id: 'salon-1' },
    })
    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', valor: 120 },
      { 'x-salon-id': 'salon-1' },
    ))

    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('Valor excede')
    expect(mockSaldoUpdateMany).not.toHaveBeenCalled()
    expect(mockLedgerCreate).not.toHaveBeenCalled()
  })

  it('400 se updateMany retornar count 0 (saldo insuficiente sob concorrência)', async () => {
    mockSaldoFindFirst.mockResolvedValueOnce({
      profissionalId: 'prof-1',
      salonId: 'salon-1',
      saldoAPagar: 100,
      profissional: { nome: 'Joana' },
      salon: { id: 'salon-1' },
    })
    mockSaldoUpdateMany.mockResolvedValueOnce({ count: 0 })

    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', valor: 40 },
      { 'x-salon-id': 'salon-1' },
    ))

    expect(res.status).toBe(400)
    expect((await res.json()).erro).toContain('Saldo insuficiente')
  })

  it('reduz saldo e registra ledger de repasse sem agendamento vinculado', async () => {
    mockSaldoFindFirst.mockResolvedValueOnce({
      profissionalId: 'prof-1',
      salonId: 'salon-1',
      saldoAPagar: 100,
      profissional: { nome: 'Joana' },
      salon: { id: 'salon-1' },
    }).mockResolvedValueOnce({
      profissionalId: 'prof-1',
      salonId: 'salon-1',
      saldoAPagar: 60,
      profissional: { nome: 'Joana' },
    })

    const res = await POST(makeRequest(
      { profissionalId: 'prof-1', valor: 40 },
      { 'x-salon-id': 'salon-1' },
    ))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      profissional: 'Joana',
      valorRepasse: 40,
      saldoRestante: 60,
    })
    expect(mockSaldoUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        profissionalId: 'prof-1',
        salonId: 'salon-1',
        saldoAPagar: { gte: 40 },
      }),
      data: { saldoAPagar: { decrement: 40 } },
    }))
    expect(mockLedgerCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        salonId: 'salon-1',
        agendamentoId: null,
        tipoMovimento: 'pagamento_profissional',
        valor: -40,
        profissionalId: 'prof-1',
      }),
    }))
  })
})
