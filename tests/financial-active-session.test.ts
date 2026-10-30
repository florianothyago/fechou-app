import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@prisma/client'
import { PrismaFinanceiroRepository } from '@/modules/financeiro/infrastructure/PrismaFinanceiroRepository'
import { ForbiddenError } from '@/shared/errors/domain-errors'
import type { FinancialContext } from '@/modules/financeiro/application/ports/IFinanceiroRepository'

const currentUser = vi.fn()
const receiptLookup = vi.fn()
const balanceLookup = vi.fn()
const appointmentLookup = vi.fn()
const tx = {
  usuario: { findUnique: currentUser },
  idempotentOperation: { findUnique: receiptLookup, create: vi.fn(), update: vi.fn() },
  agendamento: { findFirst: appointmentLookup },
}
const client = {
  usuario: { findUnique: currentUser },
  saldoProfissional: { findMany: balanceLookup },
  agendamento: { findFirst: appointmentLookup },
  $transaction: (work: (transaction: typeof tx) => Promise<unknown>) => work(tx),
} as unknown as PrismaClient
const repository = new PrismaFinanceiroRepository(client)
const manager: FinancialContext = { salonId: 'salon-a', userId: 'user-a', role: 'gestor', profissionalId: null }

describe('financial active session guard', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('scopes the actor snapshot by tenant and user before exposing balances', async () => {
    currentUser.mockResolvedValue({ id: 'user-a', salonId: 'salon-a', papel: 'gestor', profissionalId: null, profissional: null })
    balanceLookup.mockResolvedValue([])

    await expect(repository.saldos(manager)).resolves.toEqual({ profissionais: [], totalGeral: 0 })
    expect(currentUser).toHaveBeenCalledWith({
      where: { id: 'user-a', salonId: 'salon-a' },
      select: { id: true, salonId: true, profissionalId: true, papel: true, profissional: { select: { salonId: true, ativo: true } } },
    })
  })

  it('denies a removed actor before reading balances', async () => {
    currentUser.mockResolvedValue(null)
    await expect(repository.saldos(manager)).rejects.toBeInstanceOf(ForbiddenError)
    expect(balanceLookup).not.toHaveBeenCalled()
  })

  it.each([
    ['close', () => repository.fechar(manager, { agendamentoId: 'appointment-a', formaPagamento: 'pix' }, 'receipt-1')],
    ['payout', () => repository.pagar(manager, { profissionalId: 'pro-a', valor: 10 }, 'receipt-2')],
    ['reversal', () => repository.estornar(manager, 'ledger-a', 'receipt-3')],
    ['expense', () => repository.despesa(manager, { valor: 10, descricao: 'Teste' }, 'receipt-4')],
    ['cash close', () => repository.fecharCaixa(manager, '2026-10-27', 'receipt-5')],
  ])('denies removed actor before %s receipt lookup', async (_label, operation) => {
    currentUser.mockResolvedValue(null)
    await expect(operation()).rejects.toBeInstanceOf(ForbiddenError)
    expect(receiptLookup).not.toHaveBeenCalled()
  })

  it('returns historical appointment context and an estimate including additions', async () => {
    currentUser.mockResolvedValue({ id: 'user-a', salonId: 'salon-a', papel: 'gestor', profissionalId: null, profissional: null })
    appointmentLookup.mockResolvedValue({
      id: 'appointment-a', status: 'finalizado', cliente: { nome: 'Ana' },
      servico: { id: 'service-a', nome: 'Corte', precoBase: 80 },
      adicionais: [{ adicional: { id: 'extra-a', nome: 'Hidratacao', preco: 15 } }],
    })

    await expect(repository.closingContext(manager, 'appointment-a')).resolves.toEqual({
      id: 'appointment-a', client: 'Ana', service: 'Corte', serviceId: 'service-a',
      price: 95, additions: ['Hidratacao'], status: 'finalizado',
      itens: [{ id: 'service-a', nome: 'Corte', tipo: 'servico', valor: 80 }, { id: 'extra-a', nome: 'Hidratacao', tipo: 'adicional', valor: 15 }],
    })
    expect(appointmentLookup).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'appointment-a', salonId: 'salon-a', cliente: { salonId: 'salon-a' },
        profissional: { salonId: 'salon-a' }, servico: { salonId: 'salon-a' },
        adicionais: { every: { adicional: { salonId: 'salon-a' } } },
      },
    }))
  })

  it('restricts professional context reads to that professional and denies other appointments', async () => {
    const context: FinancialContext = { salonId: 'salon-a', userId: 'user-p', role: 'profissional', profissionalId: 'pro-a' }
    currentUser.mockResolvedValue({ id: 'user-p', salonId: 'salon-a', papel: 'profissional', profissionalId: 'pro-a', profissional: { salonId: 'salon-a', ativo: true } })
    appointmentLookup.mockResolvedValue(null)

    await expect(repository.closingContext(context, 'appointment-b')).rejects.toThrow('Agendamento nao encontrado')
    expect(appointmentLookup).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'appointment-b', salonId: 'salon-a', profissionalId: 'pro-a',
        cliente: { salonId: 'salon-a' }, profissional: { salonId: 'salon-a' },
        servico: { salonId: 'salon-a' }, adicionais: { every: { adicional: { salonId: 'salon-a' } } },
      },
    }))
  })

  it('returns not found when an appointment or joined entity is outside the tenant context', async () => {
    currentUser.mockResolvedValue({ id: 'user-a', salonId: 'salon-a', papel: 'gestor', profissionalId: null, profissional: null })
    appointmentLookup.mockResolvedValue(null)

    await expect(repository.closingContext(manager, 'foreign-appointment')).rejects.toThrow('Agendamento nao encontrado')
    expect(appointmentLookup).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'foreign-appointment', salonId: 'salon-a', cliente: { salonId: 'salon-a' },
        profissional: { salonId: 'salon-a' }, servico: { salonId: 'salon-a' },
        adicionais: { every: { adicional: { salonId: 'salon-a' } } },
      }),
    }))
  })
})
