import { Prisma } from '@prisma/client'
import { describe, expect, it, vi } from 'vitest'
import { appendEvents, canonicalJSON, validateEvent, type EventDraft } from '../transactional-outbox'
const actor = { salonId: 'salon', actorId: 'actor' }
const event: EventDraft = { eventType: 'agendamento.alterado', schemaVersion: 1, salonId: actor.salonId, aggregateType: 'Agendamento', aggregateId: 'booking', occurredAt: new Date(), payload: { salonId: actor.salonId, agendamentoId: 'booking', motivo: 'reagendado' } }
describe('REM-001E event contract', () => {
  it('E-01: canonical fingerprint ignores key order and rejects non-JSON', () => {
    expect(canonicalJSON({ b: 1, a: [2, 3] })).toBe(canonicalJSON({ a: [2, 3], b: 1 }))
    for (const invalid of [NaN, undefined, new Date(), { value: undefined }]) expect(() => canonicalJSON(invalid)).toThrow()
  })
  it('E-01: version, type, payload, context and aggregate are runtime-validated', () => {
    expect(() => validateEvent(actor, event)).not.toThrow()
    for (const invalid of [{ schemaVersion: 2 }, { eventType: 'unknown' }, { payload: { salonId: 'other' } }, { aggregateId: 'other' }, { payload: { ...event.payload, motivo: 'unknown' } }]) expect(() => validateEvent(actor, { ...event, ...invalid } as EventDraft)).toThrow()
  })
  it('E-02: writer uses supplied tx only, deterministic identities and propagates persistence errors', async () => {
    const create = vi.fn().mockResolvedValue({})
    const tx = { domainEventOutbox: { create } } as unknown as Prisma.TransactionClient
    await appendEvents(tx, actor, 'scope', 'op', [event, event])
    const ids = create.mock.calls.map(call => call[0].data.eventId)
    expect(new Set(ids).size).toBe(2)
    await appendEvents(tx, actor, 'scope', 'op', [event])
    expect(create.mock.calls[2][0].data.eventId).toBe(ids[0])
    expect(event.payload).toEqual({ salonId: 'salon', agendamentoId: 'booking', motivo: 'reagendado' })
    create.mockRejectedValueOnce(Error('disk failed'))
    await expect(appendEvents(tx, actor, 'scope', 'op', [event])).rejects.toThrow('disk failed')
  })
})
