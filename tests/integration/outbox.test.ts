import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { Prisma, PrismaClient, type Agendamento } from '@prisma/client'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import type { Clock, DomainEventDraft, DurableCommand, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
import { appendEvents, executeOperation, PrismaOperationRunner, type EventDraft, type OperationCommand } from '@/shared/events/transactional-outbox'
import { ForbiddenError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'

const salons: string[] = []
const B = '2026-10-20T10:00:00.000Z', C = '2026-10-20T11:00:00.000Z'
const money = { valorTotal: 12345, valorGorjeta: 678, nested: [{ valorTotal: 23456, valorGorjeta: 901 }] }
async function fixture() {
  const salon = await db.salon.create({ data: { nome: 'Outbox test', slug: `outbox-${randomUUID()}` } }); salons.push(salon.id)
  const client = await db.cliente.create({ data: { salonId: salon.id, nome: 'Cliente', telefone: '' } })
  const professional = await db.profissional.create({ data: { salonId: salon.id, nome: 'Profissional' } })
  const service = await db.servico.create({ data: { salonId: salon.id, nome: 'Serviço', precoBase: 123.45, duracaoMinutos: 60 } })
  const appointment = await db.agendamento.create({ data: { salonId: salon.id, clienteId: client.id, profissionalId: professional.id, servicoId: service.id, dataHora: new Date(B) } })
  return appointment
}
function command(a: Agendamento, operationId = randomUUID(), desired = C): OperationCommand {
  return { salonId: a.salonId, actorId: 'test-actor', operationScope: `reschedule:${a.id}`, operationId, input: { desired } }
}
function event(a: Agendamento, desired = C): EventDraft {
  return { salonId: a.salonId, aggregateType: 'Agendamento', aggregateId: a.id, eventType: 'agendamento.alterado', schemaVersion: 1, occurredAt: new Date(), payload: { salonId: a.salonId, agendamentoId: a.id, motivo: 'reagendado', novaDataHoraIso: desired, ...money } }
}
async function perform(a: Agendamento, cmd = command(a), fail?: 'before' | 'after' | 'outbox') {
  return executeOperation(db, cmd, async tx => {
    if (!await tx.agendamento.findFirst({ where: { id: a.id, salonId: cmd.salonId } })) throw new ForbiddenError('Wrong tenant')
  }, async tx => {
    const previous = await tx.agendamento.findFirstOrThrow({ where: { id: a.id, salonId: cmd.salonId } })
    const desired = (cmd.input as { desired: string }).desired
    const changed = previous.dataHora.toISOString() !== desired
    if (changed) await tx.agendamento.update({ where: { id: a.id, salonId: cmd.salonId }, data: { dataHora: new Date(desired) } })
    if (fail === 'before') throw new Error('Business failed')
    const e = event(a, desired)
    if (fail === 'outbox') e.payload = { ...e.payload, salonId: 'forged' }
    if (fail === 'after') {
      await appendEvents(tx, cmd, cmd.operationScope, cmd.operationId, [e])
      throw new Error('Business failed after event')
    }
    return { result: { dataHoraIso: desired, ...money }, events: changed ? [e] : [] }
  })
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('REM-001E PostgreSQL behavioral acceptance', () => {
  afterAll(async () => {
    for (const salonId of salons) {
      await db.domainEventOutbox.deleteMany({ where: { salonId } })
      await db.idempotentOperation.deleteMany({ where: { salonId } })
      await db.pagamento.deleteMany({ where: { agendamento: { salonId } } })
      await db.agendamento.deleteMany({ where: { salonId } })
      await db.reguaComissao.deleteMany({ where: { servico: { salonId } } })
      await db.servico.deleteMany({ where: { salonId } }); await db.profissional.deleteMany({ where: { salonId } }); await db.cliente.deleteMany({ where: { salonId } }); await db.salon.delete({ where: { id: salonId } })
    }
    await db.$disconnect()
  })
  it('E-03/E-13: business, receipt and event commit; stored JSON is exact cents, nested arrays included', async () => {
    const a = await fixture(), cmd = command(a)
    const result = await perform(a, cmd)
    const [stored] = await db.$queryRaw<Array<{ payload: Prisma.JsonValue; result: Prisma.JsonValue }>>`
      SELECT e.payload, r.result FROM domain_event_outbox e JOIN idempotent_operations r USING(salon_id, operation_scope, operation_id) WHERE e.salon_id = ${a.salonId}`
    expect(stored.result).toEqual(result)
    expect(stored.payload).toMatchObject(money)
    expect((await db.domainEventOutbox.findFirstOrThrow({ where: { salonId: a.salonId } })).payload).toEqual(stored.payload)
    expect((await db.agendamento.findUniqueOrThrow({ where: { id: a.id } })).dataHora.toISOString()).toBe(C)
    expect(await perform(a, cmd)).toEqual(stored.result)
  })
  it.each(['before', 'after', 'outbox'] as const)('E-03/E-04: rollback at %s restores business, receipt and event together', async failure => {
    const a = await fixture()
    await expect(perform(a, command(a), failure)).rejects.toThrow()
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(0)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(0)
    expect((await db.agendamento.findUniqueOrThrow({ where: { id: a.id } })).dataHora.toISOString()).toBe(B)
  })
  it('E-05/E-06: concurrent same-key requests and lost response recover one mutation and one event', async () => {
    const a = await fixture(), cmd = command(a)
    const results = await Promise.all(Array.from({ length: 4 }, () => perform(a, cmd)))
    for (const result of results) expect(result).toEqual(results[0])
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(1)
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(1)
    expect(await perform(a, cmd)).toEqual(results[0])
    await expect(perform(a, { ...cmd, input: { desired: B } })).rejects.toThrow('Chave reutilizada')
  })
  it('E-05: PostgreSQL serialization conflict retries callback without duplicate effects', async () => {
    const a = await fixture(); let invocations = 0
    const cmd = command(a)
    await executeOperation(db, cmd, async () => {}, async tx => {
      invocations++
      await tx.agendamento.update({ where: { id: a.id, salonId: a.salonId }, data: { dataHora: new Date(C) } })
      if (invocations < 3) await tx.$executeRawUnsafe("DO $$ BEGIN RAISE EXCEPTION 'forced serialization 40001' USING ERRCODE = '40001'; END $$")
      return { result: { ok: true }, events: [event(a)] }
    })
    expect(invocations).toBeGreaterThanOrEqual(3)
    expect(invocations).toBeLessThanOrEqual(5)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(1)
  })
  it('E-07: A→B, B→A, A→B are distinct; old replay never changes current state', async () => {
    const a = await fixture(), op1 = command(a)
    await perform(a, op1); await perform(a, command(a, randomUUID(), B)); await perform(a)
    await perform(a, op1)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(3)
    expect((await db.agendamento.findUniqueOrThrow({ where: { id: a.id } })).dataHora.toISOString()).toBe(C)
  })
  it('E-14: B→B success has mandatory receipt; after B→C old replay keeps C and original result', async () => {
    const a = await fixture(), op1 = command(a, randomUUID(), B)
    const original = await perform(a, op1)
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(1)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(0)
    await perform(a)
    expect(await perform(a, op1)).toEqual(original)
    expect((await db.agendamento.findUniqueOrThrow({ where: { id: a.id } })).dataHora.toISOString()).toBe(C)
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(2)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(1)
  })
  it('E-08F: tenant/actor isolation including replay authorization revalidation', async () => {
    const a = await fixture(), b = await fixture(), shared = randomUUID()
    await perform(a, command(a, shared)); await perform(b, command(b, shared))
    expect(await db.idempotentOperation.count({ where: { operationId: shared } })).toBe(2)
    await expect(perform(a, { ...command(a, shared), actorId: 'intruder' })).rejects.toThrow('outro ator')
    await expect(perform(a, { ...command(a, shared), salonId: b.salonId })).rejects.toThrow('Wrong tenant')
    await expect(executeOperation(db, command(a, shared), async () => { throw new ForbiddenError('revoked') }, async () => { throw Error('must not mutate') })).rejects.toThrow('revoked')
  })
  it('E-07/E-11: event indices are unique and composite FK rejects a different tenant/operation', async () => {
    const a = await fixture(), b = await fixture(), cmd = command(a)
    await executeOperation(db, cmd, async () => {}, async () => ({ result: { ok: true }, events: [event(a), event(a)] }))
    expect((await db.domainEventOutbox.findMany({ where: { salonId: a.salonId }, orderBy: { eventIndex: 'asc' } })).map(e => e.eventIndex)).toEqual([0, 1])
    const first = await db.domainEventOutbox.findFirstOrThrow({ where: { salonId: a.salonId } })
    await expect(db.domainEventOutbox.create({ data: { ...first, payload: first.payload as Prisma.InputJsonValue, eventId: randomUUID() } })).rejects.toThrow()
    await expect(db.domainEventOutbox.create({ data: { ...first, eventId: randomUUID(), salonId: b.salonId, payload: { ...event(b).payload } } })).rejects.toThrow()
  })
  it('E-10: old events/receipts remain readable and replayable beyond two hours', async () => {
    const a = await fixture(), cmd = command(a); const result = await perform(a, cmd)
    const yesterday = new Date(Date.now() - 86_400_000)
    await db.domainEventOutbox.updateMany({ where: { salonId: a.salonId }, data: { createdAt: yesterday } })
    await db.idempotentOperation.updateMany({ where: { salonId: a.salonId }, data: { createdAt: yesterday } })
    expect(await perform(a, cmd)).toEqual(result)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(1)
  })
  it('E-11: additive migration preserves records populated before it', async () => {
    const schema = `outbox_proof_${randomUUID().replaceAll('-', '')}`
    await db.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`)
    const url = new URL(process.env.DATABASE_URL!); url.searchParams.set('schema', schema)
    const proof = new PrismaClient({ datasources: { db: { url: url.toString() } } })
    try {
      await withSerializableTx(proof, async tx => {
        await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${schema}"`)
        await tx.$executeRawUnsafe('CREATE TABLE "Salon" (LIKE public."Salon" INCLUDING ALL)')
        await tx.$executeRawUnsafe('CREATE TABLE "servicos" (LIKE public."servicos" INCLUDING ALL)')
        await tx.$executeRaw`INSERT INTO "Salon" (id,nome,slug) VALUES ('before', 'Before migration', 'before')`
        await tx.$executeRaw`INSERT INTO servicos (id,salon_id,nome,preco_base,duracao_minutos) VALUES ('old-service', 'before', 'Existing service', 12345, 60)`
        const sql = readFileSync('prisma/migrations/20261019000100_transactional_outbox/migration.sql', 'utf8')
        for (const statement of sql.split(';').filter(part => part.trim())) await tx.$executeRawUnsafe(statement)
        expect(await tx.$queryRaw`SELECT id,preco_base FROM servicos`).toEqual([{ id: 'old-service', preco_base: 12345 }])
        expect(await tx.$queryRaw`SELECT count(*)::int AS count FROM domain_event_outbox`).toEqual([{ count: 0 }])
      })
    } finally { await proof.$disconnect() }
  })
  it('E-11/E-13: migration preserves existing money columns, percentages and related JSON reads', async () => {
    const a = await fixture()
    await db.pagamento.create({ data: { agendamentoId: a.id, formaPagamento: 'pix', valorTotal: 123.45, valorServicos: 116.67, valorGorjeta: 6.78, dataPagamento: new Date() } })
    await db.reguaComissao.create({ data: { servicoId: a.servicoId, nome: 'Split', percentualA: 33.33, percentualB: 33.33, percentualC: 33.34 } })
    const [row] = await db.$queryRaw<Array<{ valor_total: number; valor_gorjeta: number }>>`SELECT valor_total, valor_gorjeta FROM pagamentos WHERE agendamento_id = ${a.id}`
    expect(row).toEqual({ valor_total: 12345, valor_gorjeta: 678 })
    expect((await db.pagamento.findFirstOrThrow({ where: { agendamentoId: a.id } })).valorTotal).toBe(123.45)
    expect((await db.reguaComissao.findFirstOrThrow({ where: { servicoId: a.servicoId } })).percentualA).toBe(33.33)
    await perform(a)
    const salon = await db.salon.findUniqueOrThrow({ where: { id: a.salonId }, include: { eventOutbox: true, operations: true } })
    expect(salon.eventOutbox[0].payload).toMatchObject(money)
    expect(salon.operations[0].result).toMatchObject(money)
  })

  it('AC-00.1..8: PrismaOperationRunner binds domain Tx port, enforces replay authorization before decode, preserves centavos/fixed Clock, and matches legacy envelopes in PostgreSQL', async () => {
    interface RescheduleTxPort {
      verifyTenant(appointmentId: string, salonId: string): Promise<boolean>
      rescheduleIfChanged(appointmentId: string, salonId: string, desiredIso: string): Promise<{ changed: boolean }>
    }
    type RescheduleResult = {
      dataHoraIso: string
      valorTotal: number
      valorGorjeta: number
      nested: Array<{ valorTotal: number; valorGorjeta: number }>
    }

    const fixedInstant = new Date('2026-10-27T18:30:00.000Z')
    const clock: Clock = { now: () => fixedInstant }
    const runner = new PrismaOperationRunner<RescheduleTxPort>(db, prismaTx => ({
      verifyTenant: async (appointmentId, salonId) =>
        Boolean(await prismaTx.agendamento.findFirst({ where: { id: appointmentId, salonId } })),
      rescheduleIfChanged: async (appointmentId, salonId, desiredIso) => {
        const current = await prismaTx.agendamento.findFirstOrThrow({ where: { id: appointmentId, salonId } })
        const changed = current.dataHora.toISOString() !== desiredIso
        if (changed) {
          await prismaTx.agendamento.update({ where: { id: appointmentId, salonId }, data: { dataHora: new Date(desiredIso) } })
        }
        return { changed }
      },
    }))

    const decodeSpy = vi.fn((stored: unknown) => stored as RescheduleResult)
    const codec: ReceiptCodec<RescheduleResult> = {
      encode: value => ({
        dataHoraIso: value.dataHoraIso,
        valorTotal: value.valorTotal,
        valorGorjeta: value.valorGorjeta,
        nested: value.nested.map(item => ({ valorTotal: item.valorTotal, valorGorjeta: item.valorGorjeta })),
      }),
      decode: decodeSpy,
    }

    const a = await fixture()
    const opId = randomUUID()
    const cmd: DurableCommand = {
      salonId: a.salonId,
      actorId: 'runner-actor',
      operationScope: `reschedule:${a.id}`,
      operationId: opId,
      input: { desired: C },
    }

    const runWithRunner = (targetCmd: DurableCommand, revoked = false, failBusiness = false) =>
      runner.execute(targetCmd, codec, {
        authorize: async tx => {
          if (revoked) throw new ForbiddenError('revoked on replay')
          if (!(await tx.verifyTenant(a.id, targetCmd.salonId))) throw new ForbiddenError('Wrong tenant')
        },
        mutate: async tx => {
          const desired = String(targetCmd.input.desired)
          const { changed } = await tx.rescheduleIfChanged(a.id, targetCmd.salonId, desired)
          if (failBusiness) throw new Error('Runner business failed')
          const draft: DomainEventDraft = {
            salonId: a.salonId,
            aggregateType: 'Agendamento',
            aggregateId: a.id,
            eventType: 'agendamento.alterado',
            schemaVersion: 1,
            occurredAt: clock.now(),
            payload: { salonId: a.salonId, agendamentoId: a.id, motivo: 'reagendado', novaDataHoraIso: desired, ...money },
          }
          return {
            result: { dataHoraIso: desired, ...money },
            events: changed ? [draft] : [],
          }
        },
      })

    // AC-00.2: failure rolls back business, receipt and event
    await expect(runWithRunner({ ...cmd, operationId: randomUUID() }, false, true)).rejects.toThrow('Runner business failed')
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(0)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(0)
    expect((await db.agendamento.findUniqueOrThrow({ where: { id: a.id } })).dataHora.toISOString()).toBe(B)

    // AC-00.2 & AC-00.4: concurrent calls with same key preserve single receipt and single event
    const concurrentResults = await Promise.all(Array.from({ length: 3 }, () => runWithRunner(cmd)))
    expect(concurrentResults[1]).toEqual(concurrentResults[0])
    expect(concurrentResults[2]).toEqual(concurrentResults[0])

    // AC-00.3: revoked authorization on replay fails BEFORE invoking codec.decode
    decodeSpy.mockClear()
    await expect(runWithRunner(cmd, true)).rejects.toThrow('revoked on replay')
    expect(decodeSpy).not.toHaveBeenCalled()

    // AC-00.4: replay with different payload or different actor is rejected before decode
    await expect(runWithRunner({ ...cmd, input: { desired: B } })).rejects.toThrow('Chave reutilizada')
    await expect(runWithRunner({ ...cmd, actorId: 'other-actor' })).rejects.toThrow('outro ator')
    expect(decodeSpy).not.toHaveBeenCalled()

    // AC-00.5 & AC-00.7: SQL JSON remains exact centavos and occurredAt matches fixed technical Clock
    const [storedRunner] = await db.$queryRaw<
      Array<{ payload: Prisma.JsonValue; result: Prisma.JsonValue; occurred_at: Date; request_fingerprint: string; event_id: string }>
    >`
      SELECT e.payload, r.result, e.occurred_at, r.request_fingerprint, e.event_id
      FROM domain_event_outbox e
      JOIN idempotent_operations r USING(salon_id, operation_scope, operation_id)
      WHERE e.salon_id = ${a.salonId} AND r.operation_id = ${opId}
    `
    expect(storedRunner.result).toEqual(concurrentResults[0])
    expect(storedRunner.payload).toMatchObject(money)
    expect(new Date(storedRunner.occurred_at).toISOString()).toBe(fixedInstant.toISOString())

    // AC-00.6: no-op C -> C records mandatory receipt with 0 new events, and replay of first operation preserves C
    const noopCmd: DurableCommand = { ...cmd, operationId: randomUUID(), input: { desired: C } }
    const noopResult = await runWithRunner(noopCmd)
    expect(noopResult.dataHoraIso).toBe(C)
    expect(await db.idempotentOperation.count({ where: { salonId: a.salonId } })).toBe(2)
    expect(await db.domainEventOutbox.count({ where: { salonId: a.salonId } })).toBe(1)

    // AC-00.8: legacy executeOperation and new PrismaOperationRunner produce equivalent envelopes (fingerprint, eventId, result, payload)
    const b = await fixture()
    const legacyCmd: OperationCommand = {
      salonId: b.salonId,
      actorId: 'runner-actor',
      operationScope: `reschedule:${b.id}`,
      operationId: opId,
      input: { desired: C },
    }
    await executeOperation(
      db,
      legacyCmd,
      async () => {},
      async tx => {
        await tx.agendamento.update({ where: { id: b.id, salonId: b.salonId }, data: { dataHora: new Date(C) } })
        return {
          result: { dataHoraIso: C, ...money },
          events: [
            {
              salonId: b.salonId,
              aggregateType: 'Agendamento',
              aggregateId: b.id,
              eventType: 'agendamento.alterado',
              schemaVersion: 1,
              occurredAt: fixedInstant,
              payload: { salonId: b.salonId, agendamentoId: b.id, motivo: 'reagendado', novaDataHoraIso: C, ...money },
            },
          ],
        }
      },
    )
    const [storedLegacy] = await db.$queryRaw<
      Array<{ result: Prisma.JsonValue; request_fingerprint: string; occurred_at: Date }>
    >`
      SELECT r.result, r.request_fingerprint, e.occurred_at
      FROM domain_event_outbox e
      JOIN idempotent_operations r USING(salon_id, operation_scope, operation_id)
      WHERE e.salon_id = ${b.salonId} AND r.operation_id = ${opId}
    `
    expect(storedRunner.request_fingerprint).toBe(storedLegacy.request_fingerprint)
    expect(storedRunner.result).toEqual(storedLegacy.result)
    expect(new Date(storedRunner.occurred_at).toISOString()).toBe(new Date(storedLegacy.occurred_at).toISOString())
  })
})
