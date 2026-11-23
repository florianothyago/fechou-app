import type { Prisma } from '@prisma/client'
import { expect, it, vi } from 'vitest'
import { buildMessageCompletion, claimMessageOnTx } from '../application/use-cases/ComunicacaoUseCases'
import type { ClaimedMessage, GatewayResult } from '../application/ports/IComunicacaoRepository'
import { PrismaComunicacaoTx } from './PrismaComunicacaoTx'

it('encerra tentativa vencida como incerta sem conceder nova concessão de envio', async () => {
  const now = new Date('2026-11-22T12:00:00Z')
  const updateMany = vi.fn().mockResolvedValue({ count: 1 })
  const eventCreate = vi.fn()
  const query = vi.fn().mockResolvedValueOnce([{ id: 'm1' }]).mockResolvedValueOnce([])
  const tx = new PrismaComunicacaoTx({
    $queryRaw: query,
    mensagemDisparo: {
      findFirstOrThrow: vi.fn().mockResolvedValue({
        id: 'm1', status: 'PROCESSANDO', leaseOwner: 'worker-antigo', attempts: 5,
      }),
      updateMany,
    },
    idempotentOperation: { create: vi.fn() },
    domainEventOutbox: { create: eventCreate },
  } as unknown as Prisma.TransactionClient, 's1')
  const acquire = vi.spyOn(tx, 'acquireMessage')

  await expect(claimMessageOnTx(tx, 'worker-novo', now)).resolves.toEqual({ skip: true })
  expect(acquire).not.toHaveBeenCalled()
  expect(updateMany).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'm1', salonId: 's1', status: 'PROCESSANDO', leaseOwner: 'worker-antigo', leaseUntil: { lte: now } },
    data: {
      status: 'FALHOU', resultadoIncerto: true, erroDetalhe: 'RESULTADO_INCERTO_LEASE_VENCIDA',
      leaseOwner: null, leaseUntil: null, enviadoEm: null, nextAttemptAt: null,
    },
  })
  expect(eventCreate).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ eventType: 'mensagem.status', aggregateId: 'm1' }),
  }))
  await expect(claimMessageOnTx(tx, 'worker-novo', now)).resolves.toBeNull()
})

it.each<{ result: GatewayResult; stored: { provedorMensagemId?: string } }>([
  { result: { ok: true, providerMessageId: 'wa-1' }, stored: { provedorMensagemId: 'wa-1' } },
  { result: { ok: true }, stored: {} },
  { result: { ok: true, simulated: true, providerMessageId: 'sim-1' }, stored: {} },
])('preserva apenas o recibo de envio real em $result', async ({ result, stored }) => {
  const now = new Date('2026-11-23T12:00:00Z')
  const updateMany = vi.fn().mockResolvedValue({ count: 1 })
  const tx = new PrismaComunicacaoTx({
    mensagemDisparo: {
      updateMany,
      findFirstOrThrow: vi.fn().mockResolvedValue({ categoriaMeta: null }),
    },
  } as unknown as Prisma.TransactionClient, 's1')
  const completion = buildMessageCompletion({ attempts: 1 } as ClaimedMessage, result, now)

  await expect(tx.finishMessage({ id: 'm1', owner: 'worker1', now }, completion)).resolves.toBe(true)
  expect(updateMany).toHaveBeenCalledExactlyOnceWith({
    where: { id: 'm1', salonId: 's1', status: 'PROCESSANDO', leaseOwner: 'worker1', leaseUntil: { gte: now } },
    data: {
      status: result.simulated ? 'PREPARADA_TESTE' : 'ENVIADO',
      resultadoIncerto: false, erroDetalhe: null,
      leaseOwner: null, leaseUntil: null, enviadoEm: result.simulated ? null : now, nextAttemptAt: null,
      ...stored,
    },
  })
})
