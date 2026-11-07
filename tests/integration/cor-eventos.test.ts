import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/shared/db/client'
import { GET } from '@/app/api/eventos/route'
import { appendEvents } from '@/shared/events/transactional-outbox'
import { cleanupSalon } from '../helpers/postgres-fixtures'

const salons: string[] = []
const actors = new Map<string, { gestor: string; recepcionista: string; profissional: string; profissionalId: string }>()
async function fixture() {
  const salon = await db.salon.create({ data: { nome: 'Eventos COR05', slug: `eventos-${randomUUID()}` } })
  salons.push(salon.id)
  const pro = await db.profissional.create({ data: { salonId: salon.id, nome: 'Executora eventos' } })
  const users = await Promise.all((['gestor', 'recepcionista', 'profissional'] as const).map(papel => db.usuario.create({ data: { salonId: salon.id, nome: papel, papel, email: `events-${randomUUID()}@example.test`, senha: 'fixture-only', ...(papel === 'profissional' ? { profissionalId: pro.id } : {}) } })))
  actors.set(salon.id, { gestor: users[0].id, recepcionista: users[1].id, profissional: users[2].id, profissionalId: pro.id })
  const operationId = randomUUID()
  await db.idempotentOperation.create({ data: { salonId: salon.id, operationScope: 'cor05', operationId, actorId: 'fixture', requestFingerprint: 'fixture' } })
  return { salonId: salon.id, operationId }
}
async function seed(f: Awaited<ReturnType<typeof fixture>>, count: number, options: { prefix: string; createdAt: Date; type?: string; professional?: string; start?: number }) {
  const rows = Array.from({ length: count }, (_, i) => {
    const n = (options.start ?? 0) + i
    return { eventId: `${options.prefix}-${String(n).padStart(4, '0')}`, eventType: options.type ?? 'agendamento.criado', schemaVersion: 1, salonId: f.salonId, aggregateType: options.type === 'caixa.fechado' ? 'FechamentoCaixa' : 'Agendamento', aggregateId: `resource-${n}`, operationScope: 'cor05', operationId: f.operationId, eventIndex: n, occurredAt: options.createdAt, createdAt: options.createdAt, payload: { profissionalId: options.professional ?? actors.get(f.salonId)!.profissionalId, segredo: 'privado', valorTotal: 12345 } }
  })
  await db.domainEventOutbox.createMany({ data: rows })
  return rows.map(r => r.eventId)
}
async function open(salonId: string, cursor: string, role: 'gestor' | 'recepcionista' | 'profissional' = 'gestor') {
  const actor = actors.get(salonId)!
  const abort = new AbortController()
  const response = await GET(new Request('http://localhost/api/eventos', { headers: { 'x-salon-id': salonId, 'x-user-id': actor[role], 'x-user-role': role, 'x-session-version': '0', ...(role === 'profissional' ? { 'x-profissional-id': actor.profissionalId } : {}), 'Last-Event-ID': cursor }, signal: abort.signal }))
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('text/event-stream')
  const reader = response.body!.getReader()
  return { reader, close: async () => { abort.abort(); await reader.cancel() } }
}
async function readAtLeast(reader: ReadableStreamDefaultReader<Uint8Array>, count: number) {
  let text = ''
  while ((text.match(/^id: /gm) ?? []).length < count) {
    const result = await Promise.race([reader.read(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timeout lendo ${count} eventos`)), 8000))])
    if (result.done) throw new Error('Canal fechou antes dos eventos esperados')
    text += new TextDecoder().decode(result.value)
  }
  return text
}
const idsFrom = (text: string) => [...text.matchAll(/^id: (.+)$/gm)].map(m => m[1])
async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, marker: string) {
  let text = ''
  while (!idsFrom(text).includes(marker)) text += await readAtLeast(reader, 1)
  return text
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR05 handler + PostgreSQL', () => {
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('EVT-01: rollback não chega ao canal; evento transacional confirmado chega após abrir a conexão', async () => {
    const f = await fixture(), at = new Date()
    const [anchor] = await seed(f, 1, { prefix: 'anchor', createdAt: at })
    const operationId = randomUUID()
    await db.idempotentOperation.create({ data: { salonId: f.salonId, operationScope: 'cor05', operationId, actorId: 'fixture', requestFingerprint: 'fixture' } })
    const event = { eventType: 'agendamento.confirmado' as const, schemaVersion: 1 as const, salonId: f.salonId, aggregateType: 'Agendamento' as const, aggregateId: 'committed-resource', occurredAt: at, payload: { salonId: f.salonId, agendamentoId: 'committed-resource', profissionalId: actors.get(f.salonId)!.profissionalId } }
    const stream = await open(f.salonId, anchor)
    try {
      await expect(db.$transaction(async tx => {
        await appendEvents(tx, { salonId: f.salonId, actorId: 'fixture' }, 'cor05', operationId, [{ ...event, aggregateId: 'rolled-back-resource', payload: { ...event.payload, agendamentoId: 'rolled-back-resource' } }])
        throw new Error('induced rollback')
      })).rejects.toThrow('induced rollback')
      expect(await db.domainEventOutbox.count({ where: { salonId: f.salonId, aggregateId: 'rolled-back-resource' } })).toBe(0)
      await db.$transaction(tx => appendEvents(tx, { salonId: f.salonId, actorId: 'fixture' }, 'cor05', operationId, [event]))
      const text = await readAtLeast(stream.reader, 1)
      expect(text).toContain('committed-resource')
      expect(text).not.toContain('rolled-back-resource')
      expect(await db.domainEventOutbox.count({ where: { salonId: f.salonId } })).toBe(2)
    } finally { await stream.close() }
  })

  it('EVT-01: evento inserido antes da abertura e confirmado após a primeira leitura chega na sobreposição', async () => {
    const f = await fixture(), at = new Date(Date.now() - 1000)
    const [anchor] = await seed(f, 1, { prefix: 'anchor-late', createdAt: at })
    const [marker] = await seed(f, 1, { prefix: 'marker-late', createdAt: new Date(), start: 1 })
    const operationId = randomUUID(), eventId = `late-${randomUUID()}`
    await db.idempotentOperation.create({ data: { salonId: f.salonId, operationScope: 'cor05-late', operationId, actorId: 'fixture', requestFingerprint: 'fixture' } })
    let release!: () => void
    let inserted!: () => void
    const insertedPromise = new Promise<void>(resolve => { inserted = resolve })
    const commitGate = new Promise<void>(resolve => { release = resolve })
    const transaction = db.$transaction(async tx => {
      await tx.domainEventOutbox.create({ data: { eventId, eventType: 'agendamento.confirmado', schemaVersion: 1, salonId: f.salonId, aggregateType: 'Agendamento', aggregateId: 'late-resource', operationScope: 'cor05-late', operationId, eventIndex: 0, occurredAt: at, createdAt: at, payload: { salonId: f.salonId, agendamentoId: 'late-resource', profissionalId: actors.get(f.salonId)!.profissionalId } } })
      inserted()
      await commitGate
    }, { timeout: 15000 })
    let stream: Awaited<ReturnType<typeof open>> | undefined
    try {
      await insertedPromise
      expect(await db.domainEventOutbox.count({ where: { eventId } })).toBe(0)
      stream = await open(f.salonId, anchor)
      const first = await readUntil(stream.reader, marker)
      expect(idsFrom(first)).not.toContain(eventId)
      release()
      await transaction
      expect(await db.domainEventOutbox.count({ where: { eventId } })).toBe(1)
      const later = await readUntil(stream.reader, eventId)
      expect(idsFrom(later)).toContain(eventId)
      expect(later).toContain('late-resource')
    } finally {
      release()
      await transaction
      await stream?.close()
    }
  }, 20000)

  it('EVT-02: retoma por cursor e pagina 121 eventos com timestamp idêntico em ordem', async () => {
    const f = await fixture(), at = new Date(Date.now() - 1000)
    const ids = await seed(f, 122, { prefix: 'tie', createdAt: at })
    const stream = await open(f.salonId, ids[0])
    try {
      const text = await readAtLeast(stream.reader, 121)
      expect(idsFrom(text)).toEqual(ids.slice(1))
      expect(text).not.toContain('privado')
      expect(text).not.toContain('12345')
      expect(await db.domainEventOutbox.count({ where: { salonId: f.salonId } })).toBe(122)
    } finally { await stream.close() }
  })

  it('EVT-03: mais de 500 IDs são entregues; repetição não escreve na operação nem na outbox', async () => {
    const f = await fixture(), at = new Date(Date.now() - 1000)
    const ids = await seed(f, 502, { prefix: 'burst', createdAt: at })
    const stream = await open(f.salonId, ids[0])
    try {
      const first = await readAtLeast(stream.reader, 501)
      expect(idsFrom(first)).toEqual(ids.slice(1))
      // A memória limitada pode repetir eventos: evento é invalidação, não comando.
      const repeated = await readAtLeast(stream.reader, 1)
      expect(ids).toContain(idsFrom(repeated)[0])
      expect(await db.domainEventOutbox.count({ where: { salonId: f.salonId } })).toBe(502)
      expect(await db.idempotentOperation.count({ where: { salonId: f.salonId } })).toBe(1)
    } finally { await stream.close() }
  }, 15000)

  it('EVT-04: cursor de outro salão ou inexistente e filtros de papel não vazam dados', async () => {
    const f = await fixture(), other = await fixture(), at = new Date(Date.now() - 1000)
    const [foreign] = await seed(other, 1, { prefix: 'foreign', createdAt: at })
    const own = await seed(f, 120, { prefix: 'a-own', createdAt: at, professional: actors.get(f.salonId)!.profissionalId })
    const otherPro = await seed(f, 120, { prefix: 'b-other-pro', createdAt: at, professional: 'p2', start: 120 })
    const money = await seed(f, 120, { prefix: 'c-money', createdAt: at, type: 'caixa.fechado', start: 240 })
    const [marker] = await seed(f, 1, { prefix: 'z-marker', createdAt: at, start: 360 })
    for (const cursor of [foreign, 'missing']) {
      for (const [role, expected] of [
        ['gestor', [...own, ...otherPro, ...money, marker]],
        ['recepcionista', [...own, ...otherPro, marker]],
        ['profissional', [...own, marker]],
      ] as const) {
        const stream = await open(f.salonId, cursor, role)
        try {
          const text = await readUntil(stream.reader, marker)
          expect(idsFrom(text)).toEqual(expected)
          expect(text).not.toContain(foreign)
          expect(text).not.toContain('privado')
          expect(text).not.toContain('12345')
        } finally { await stream.close() }
      }
    }
  })
})
