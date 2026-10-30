import { describe, expect, it } from 'vitest'
import { validateEvent } from '@/shared/events/transactional-outbox'
import type { DomainEventDraft } from '@/shared/application/ports/IDurableOperation'

const actor = { salonId: 's1', actorId: 'system:notificacao' }
const notification = { eventType: 'notificacao.nova', schemaVersion: 1, salonId: 's1', aggregateType: 'NotificacaoEquipe', aggregateId: 'n1', occurredAt: new Date(), payload: { salonId: 's1', notificacaoId: 'n1', destinatarioUsuarioId: 'u1' } } as unknown as DomainEventDraft

describe('evento durável de notificação', () => {
 it('vincula notificação, destinatário e salão, sem aceitar contexto divergente', () => {
  expect(() => validateEvent(actor, notification)).not.toThrow()
  expect(() => validateEvent(actor, { ...notification, aggregateId: 'outra' })).toThrow()
  expect(() => validateEvent(actor, { ...notification, payload: { ...notification.payload, destinatarioUsuarioId: '' } })).toThrow()
  expect(() => validateEvent(actor, { ...notification, payload: { ...notification.payload, salonId: 'outro' } })).toThrow()
 })
})

it('aceita falha de mensagem com identidade e salão consistentes', () => {
 const event = { eventType: 'mensagem.status', schemaVersion: 1, salonId: 's1', aggregateType: 'MensagemDisparo', aggregateId: 'm1', occurredAt: new Date(), payload: { salonId: 's1', mensagemId: 'm1', status: 'FALHOU' } } as unknown as DomainEventDraft
 expect(() => validateEvent(actor, event)).not.toThrow()
 expect(() => validateEvent(actor, { ...event, aggregateId: 'm2' })).toThrow()
})
