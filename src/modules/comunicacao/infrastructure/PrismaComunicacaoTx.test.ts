import type { Prisma } from '@prisma/client'
import { expect, it, vi } from 'vitest'
import { claimMessageOnTx } from '../application/use-cases/ComunicacaoUseCases'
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
