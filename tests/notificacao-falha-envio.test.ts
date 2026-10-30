import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '@prisma/client'
import { PrismaComunicacaoTx } from '@/modules/comunicacao/infrastructure/PrismaComunicacaoTx'

describe('notificação de falha de envio', () => {
 it('grava o evento de falha junto da mudança de estado', async () => {
  const eventCreate = vi.fn(async () => ({})), operationCreate = vi.fn(async () => ({}))
  const tx = { mensagemDisparo: { updateMany: vi.fn(async () => ({ count: 1 })) }, idempotentOperation: { create: operationCreate }, domainEventOutbox: { create: eventCreate } } as unknown as Prisma.TransactionClient
  const lease = { id: 'm1', owner: 'worker1', now: new Date('2026-10-29T12:00:00Z') }
  const result = await new PrismaComunicacaoTx(tx, 's1').finishMessage(lease, { status: 'FALHOU', erroDetalhe: null, resultadoIncerto: false, enviadoEm: null, nextAttemptAt: null })
  expect(result).toBe(true)
  expect(eventCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ eventType: 'mensagem.status', aggregateId: 'm1', payload: { salonId: 's1', mensagemId: 'm1', status: 'FALHOU' } }) }))
  expect(operationCreate).toHaveBeenCalledTimes(1)
 })
})
