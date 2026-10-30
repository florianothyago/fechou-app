import { describe, expect, it, vi } from 'vitest'
const { tx, db } = vi.hoisted(() => ({
 db: {},
 tx: {
  $queryRaw: vi.fn(), domainEventOutbox: { findFirstOrThrow: vi.fn(), create: vi.fn() },
  usuario: { findMany: vi.fn() }, notificacaoEquipe: { create: vi.fn() },
  idempotentOperation: { create: vi.fn() }, outboxConsumption: { create: vi.fn() },
 },
}))
vi.mock('@/shared/db/client', () => ({ db }))
vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({ withSerializableTx: async (_db: unknown, work: (tx: unknown) => unknown) => work(tx) }))
import { processarNotificacoes } from '@/modules/comunicacao/infrastructure/PrismaNotificacoesConsumer'

describe('consumidor de notificações', () => {
 it('grava aviso, evento ao vivo e consumo na mesma transação para a profissional dona', async () => {
  tx.$queryRaw.mockResolvedValueOnce([{ eventId: 'event-1' }]).mockResolvedValueOnce([])
  tx.domainEventOutbox.findFirstOrThrow.mockResolvedValue({ eventId: 'event-1', eventType: 'agendamento.criado', aggregateId: 'a1', payload: { profissionalId: 'p1' } })
  tx.usuario.findMany.mockResolvedValue([{ id: 'u1' }])
  tx.notificacaoEquipe.create.mockResolvedValue({ id: 'n1' })
  await expect(processarNotificacoes('s1')).resolves.toBe(1)
  expect(tx.usuario.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ salonId: 's1', profissionalId: 'p1', papel: 'profissional' }) }))
  expect(tx.notificacaoEquipe.create).toHaveBeenCalledWith({ data: { salonId: 's1', destinatarioUsuarioId: 'u1', tipo: 'reserva.nova', recursoId: 'a1' }, select: { id: true } })
  expect(tx.domainEventOutbox.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ eventType: 'notificacao.nova', aggregateId: 'n1', payload: { salonId: 's1', notificacaoId: 'n1', destinatarioUsuarioId: 'u1' } }) }))
  expect(tx.outboxConsumption.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ salonId: 's1', eventId: 'event-1', status: 'CONCLUIDO' }) }))
 })
})
