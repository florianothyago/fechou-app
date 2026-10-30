import { Prisma } from '@prisma/client'
import { db } from '@/shared/db/client'
import { appendEvents } from '@/shared/events/transactional-outbox'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { DomainEventDraft } from '@/shared/application/ports/IDurableOperation'
import { notificarEquipe } from '../application/use-cases/NotificarEquipeUseCase'

const CONSUMER = 'notificacoes-equipe-v1'
export async function processarNotificacoes(salonId: string, limit = 25) {
  let processed = 0
  for (let i = 0; i < Math.max(1, Math.min(100, limit)); i++) {
    const found = await withSerializableTx(db, async tx => {
      const [row] = await tx.$queryRaw<Array<{ eventId: string }>>(Prisma.sql`
        SELECT e.event_id AS "eventId" FROM domain_event_outbox e
        LEFT JOIN outbox_consumptions c ON c.event_id=e.event_id AND c.salon_id=e.salon_id AND c.consumer_id=${CONSUMER}
        WHERE e.salon_id=${salonId} AND c.event_id IS NULL
          AND e.event_type IN ('agendamento.criado', 'agendamento.alterado', 'mensagem.status', 'caixa.fechado')
        ORDER BY e.created_at,e.event_id FOR UPDATE OF e SKIP LOCKED LIMIT 1`)
      if (!row) return false
      const event = await tx.domainEventOutbox.findFirstOrThrow({ where: { salonId, eventId: row.eventId } })
      const payload = event.payload && typeof event.payload === 'object' && !Array.isArray(event.payload) ? event.payload as Record<string, unknown> : {}
      const created = await notificarEquipe({
        destinatarios: async profissionalId => (await tx.usuario.findMany({
          where: { salonId, ...(profissionalId ? { papel: 'profissional', profissionalId, profissional: { salonId, ativo: true } } : { papel: 'gestor' }) },
          select: { id: true },
        })).map(user => user.id),
        criar: async (destinatarioUsuarioId, tipo, recursoId) => (await tx.notificacaoEquipe.create({ data: { salonId, destinatarioUsuarioId, tipo, recursoId }, select: { id: true } })).id,
      }, { eventType: event.eventType, aggregateId: event.aggregateId, payload })
      const actor = { salonId, actorId: 'system:notificacoes' }, scope = 'notificar-equipe', operationId = event.eventId
      await tx.idempotentOperation.create({ data: { salonId, actorId: actor.actorId, operationScope: scope, operationId, requestFingerprint: event.eventId, result: { processado: true } } })
      const events: DomainEventDraft[] = created.map(item => ({ eventType: 'notificacao.nova', schemaVersion: 1, salonId, aggregateType: 'NotificacaoEquipe', aggregateId: item.id, occurredAt: new Date(), payload: { salonId, notificacaoId: item.id, destinatarioUsuarioId: item.destinatarioUsuarioId } }))
      await appendEvents(tx, actor, scope, operationId, events)
      await tx.outboxConsumption.create({ data: { salonId, consumerId: CONSUMER, eventId: event.eventId, status: 'CONCLUIDO', leaseOwner: actor.actorId, leaseUntil: new Date(), processedAt: new Date() } })
      return true
    })
    if (!found) break
    processed++
  }
  return processed
}
