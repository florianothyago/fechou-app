import { expect, it, vi } from 'vitest'
import { FinanceiroUseCases } from '@/modules/financeiro/application/use-cases/FinanceiroUseCases'
import type { FinanceiroTx } from '@/modules/financeiro/application/ports/FinanceiroTx'
import type { IFinanceiroRepository } from '@/modules/financeiro/application/ports/IFinanceiroRepository'
import type { DurableCommand, OperationCallbacks, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'

it('corta ledger por instante local e preserva a chave civil do fechamento legado', async () => {
  const list = vi.fn().mockResolvedValue([{ valor: 100 }, { valor: -40 }])
  const create = vi.fn().mockResolvedValue({ id: 'cash' })
  const tx = {
    activeIdentity: async () => ({ userId: 'u', salonId: 's', papel: 'gestor', profissionalId: null, professionalSalonId: null, professionalActive: null }),
    salonTimeZone: async () => 'America/Manaus', listLedgerForClosing: list, createCashClosing: create,
  } as unknown as FinanceiroTx
  const factory = { forActor: () => ({
    run: async <R>(work: (tx: FinanceiroTx) => Promise<R>) => work(tx),
    execute: async <R>(_command: DurableCommand, _codec: ReceiptCodec<R>, callbacks: OperationCallbacks<FinanceiroTx, R>) => {
      await callbacks.authorize(tx)
      return (await callbacks.mutate(tx)).result
    },
  }) }
  const app = new FinanceiroUseCases({} as IFinanceiroRepository, factory)
  const out = await app.fecharCaixa({ salonId: 's', userId: 'u', role: 'gestor', profissionalId: null }, '2026-11-01', 'o')
  expect(list).toHaveBeenCalledWith(new Date('2026-11-01T04:00:00Z'), new Date('2026-11-02T04:00:00Z'))
  expect(create).toHaveBeenCalledWith(new Date('2026-11-01T00:00:00Z'), 6000)
  expect(out).toEqual({ id: 'cash', data: '2026-11-01', totalCentavos: 6000 })
})
