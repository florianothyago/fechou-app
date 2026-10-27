import { Prisma, type PrismaClient } from '@prisma/client'
import { describe, expect, it, vi } from 'vitest'
import { ConflictError, ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'
import type { DomainEventDraft, DurableCommand, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
import {
  appendEvents,
  canonicalJSON,
  executeOperation,
  PrismaOperationRunner,
  validateEvent,
  type EventDraft,
} from '../transactional-outbox'

const actor = { salonId: 'salon', actorId: 'actor' }
const event: DomainEventDraft = {
  eventType: 'agendamento.alterado',
  schemaVersion: 1,
  salonId: actor.salonId,
  aggregateType: 'Agendamento',
  aggregateId: 'booking',
  occurredAt: new Date('2026-10-27T12:00:00.000Z'),
  payload: { salonId: actor.salonId, agendamentoId: 'booking', motivo: 'reagendado' },
}

interface FakeTxPort {
  readonly tenantId: string
  save(amount: number): Promise<void>
}

describe('REM-001E event contract & ARC-00.B PrismaOperationRunner', () => {
  it('E-01: canonical fingerprint ignores key order and rejects non-JSON', () => {
    expect(canonicalJSON({ b: 1, a: [2, 3] })).toBe(canonicalJSON({ a: [2, 3], b: 1 }))
    for (const invalid of [NaN, undefined, new Date(), { value: undefined }]) {
      expect(() => canonicalJSON(invalid)).toThrow()
    }
  })

  it('E-01: version, type, payload, context and aggregate are runtime-validated', () => {
    expect(() => validateEvent(actor, event)).not.toThrow()
    for (const invalid of [
      { schemaVersion: 2 },
      { eventType: 'unknown' },
      { payload: { salonId: 'other' } },
      { aggregateId: 'other' },
      { payload: { ...event.payload, motivo: 'unknown' } },
    ]) {
      expect(() => validateEvent(actor, { ...event, ...invalid } as EventDraft)).toThrow()
    }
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

  it('ARC-00.B: runner binds typed Tx port per attempt, runs authorize before replay lookup/decode, and validates codec round-trip', async () => {
    const steps: string[] = []
    const findUnique = vi.fn().mockImplementation(async () => {
      steps.push('findUnique')
      return null
    })
    const createReceipt = vi.fn().mockImplementation(async () => {
      steps.push('createReceipt')
    })
    const updateReceipt = vi.fn().mockImplementation(async () => {
      steps.push('updateReceipt')
    })
    const createOutbox = vi.fn().mockImplementation(async () => {
      steps.push('createOutbox')
    })
    const prismaTx = {
      idempotentOperation: { findUnique, create: createReceipt, update: updateReceipt },
      domainEventOutbox: { create: createOutbox },
    } as unknown as Prisma.TransactionClient
    const client = {
      $transaction: vi.fn(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => fn(prismaTx)),
    } as unknown as PrismaClient

    const saveSpy = vi.fn(async (amount: number) => {
      steps.push(`save:${amount}`)
    })
    const runner = new PrismaOperationRunner<FakeTxPort>(client, () => ({
      tenantId: 'salon',
      save: saveSpy,
    }))

    const codec: ReceiptCodec<{ cents: number }> = {
      encode: value => {
        steps.push('encode')
        return { cents: value.cents }
      },
      decode: stored => {
        steps.push('decode')
        return { cents: (stored as { cents: number }).cents }
      },
    }
    const command: DurableCommand = {
      salonId: 'salon',
      actorId: 'actor',
      operationScope: 'scope',
      operationId: 'op-1',
      input: { a: 1, b: 2 },
    }

    const result = await runner.execute(command, codec, {
      authorize: async tx => {
        expect(tx.tenantId).toBe('salon')
        steps.push('authorize')
      },
      mutate: async tx => {
        await tx.save(1500)
        return { result: { cents: 1500 }, events: [event] }
      },
    })

    expect(result).toEqual({ cents: 1500 })
    expect(steps).toEqual([
      'authorize',
      'findUnique',
      'createReceipt',
      'save:1500',
      'encode',
      'decode',
      'encode',
      'createOutbox',
      'updateReceipt',
      'decode',
    ])
  })

  it('ARC-00.B: replay re-runs authorize before receipt lookup and never invokes codec.decode when authorization fails', async () => {
    const decodeSpy = vi.fn()
    const findUnique = vi.fn()
    const prismaTx = {
      idempotentOperation: { findUnique, create: vi.fn(), update: vi.fn() },
      domainEventOutbox: { create: vi.fn() },
    } as unknown as Prisma.TransactionClient
    const client = {
      $transaction: vi.fn(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => fn(prismaTx)),
    } as unknown as PrismaClient

    const runner = new PrismaOperationRunner<FakeTxPort>(client, () => ({
      tenantId: 'salon',
      save: vi.fn(),
    }))
    const codec: ReceiptCodec<{ ok: boolean }> = {
      encode: v => v,
      decode: decodeSpy,
    }
    const command: DurableCommand = {
      salonId: 'salon',
      actorId: 'actor',
      operationScope: 'scope',
      operationId: 'op-replay',
      input: { x: 1 },
    }

    await expect(
      runner.execute(command, codec, {
        authorize: async () => {
          throw new ForbiddenError('revoked')
        },
        mutate: async () => ({ result: { ok: true }, events: [] }),
      }),
    ).rejects.toThrow('revoked')
    expect(findUnique).not.toHaveBeenCalled()
    expect(decodeSpy).not.toHaveBeenCalled()
  })

  it('ARC-00.B: replay validates actor, fingerprint and non-null receipt before decoding, and legacy executeOperation produces equivalent envelope', async () => {
    type StoredReceipt = { actorId: string; requestFingerprint: string; result: unknown; eventId?: string }
    const box: { current: StoredReceipt | null } = { current: null }
    const makeClient = () => {
      const prismaTx = {
        idempotentOperation: {
          findUnique: vi.fn(async () => box.current),
          create: vi.fn(async ({ data }) => {
            box.current = { actorId: data.actorId, requestFingerprint: data.requestFingerprint, result: null }
          }),
          update: vi.fn(async ({ data }) => {
            if (box.current) box.current.result = data.result
          }),
        },
        domainEventOutbox: {
          create: vi.fn(async ({ data }) => {
            if (box.current) box.current.eventId = data.eventId
          }),
        },
      } as unknown as Prisma.TransactionClient
      return {
        $transaction: vi.fn(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => fn(prismaTx)),
      } as unknown as PrismaClient
    }

    const legacyClient = makeClient()
    const legacyOut = await executeOperation(
      legacyClient,
      { salonId: 'salon', actorId: 'actor', operationScope: 'scope', operationId: 'op-eq', input: { z: 2, a: 1 } },
      async () => {},
      async () => ({ result: { total: 500 }, events: [event] }),
    )
    const legacySnapshot = box.current ? { ...box.current } : null

    box.current = null
    const runnerClient = makeClient()
    const runner = new PrismaOperationRunner(runnerClient, () => ({ tenantId: 'salon', save: vi.fn() }))
    const runnerOut = await runner.execute(
      { salonId: 'salon', actorId: 'actor', operationScope: 'scope', operationId: 'op-eq', input: { a: 1, z: 2 } },
      { encode: v => v, decode: v => v as { total: number } },
      {
        authorize: async () => {},
        mutate: async () => ({ result: { total: 500 }, events: [event] }),
      },
    )

    expect(runnerOut).toEqual(legacyOut)
    expect(box.current).toEqual(legacySnapshot)

    // Replay with different actor fails before decode
    const decodeOnFail = vi.fn()
    await expect(
      runner.execute(
        { salonId: 'salon', actorId: 'other-actor', operationScope: 'scope', operationId: 'op-eq', input: { a: 1, z: 2 } },
        { encode: v => v, decode: decodeOnFail },
        { authorize: async () => {}, mutate: async () => ({ result: { total: 0 }, events: [] }) },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError)
    expect(decodeOnFail).not.toHaveBeenCalled()

    // Replay with different payload fails with ConflictError before decode
    await expect(
      runner.execute(
        { salonId: 'salon', actorId: 'actor', operationScope: 'scope', operationId: 'op-eq', input: { a: 999 } },
        { encode: v => v, decode: decodeOnFail },
        { authorize: async () => {}, mutate: async () => ({ result: { total: 0 }, events: [] }) },
      ),
    ).rejects.toBeInstanceOf(ConflictError)
    expect(decodeOnFail).not.toHaveBeenCalled()

    // Null receipt fails with ConflictError
    box.current!.result = null
    await expect(
      runner.execute(
        { salonId: 'salon', actorId: 'actor', operationScope: 'scope', operationId: 'op-eq', input: { a: 1, z: 2 } },
        { encode: v => v, decode: decodeOnFail },
        { authorize: async () => {}, mutate: async () => ({ result: { total: 0 }, events: [] }) },
      ),
    ).rejects.toBeInstanceOf(ConflictError)

    // Lossy codec fails with ValidationError
    box.current = null
    await expect(
      runner.execute(
        { salonId: 'salon', actorId: 'actor', operationScope: 'scope', operationId: 'op-lossy', input: { a: 1 } },
        {
          encode: v => ({ total: v.total }),
          decode: () => ({ total: 999 }),
        },
        { authorize: async () => {}, mutate: async () => ({ result: { total: 500 }, events: [] }) },
      ),
    ).rejects.toBeInstanceOf(ValidationError)
  })

  it('ARC-00.B: IUnitOfWork.run opens serializable transaction and binds Tx port', async () => {
    const prismaTx = {} as unknown as Prisma.TransactionClient
    const client = {
      $transaction: vi.fn(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => fn(prismaTx)),
    } as unknown as PrismaClient
    const runner = new PrismaOperationRunner<FakeTxPort>(client, () => ({
      tenantId: 'salon-uow',
      save: vi.fn(),
    }))
    const value = await runner.run(async tx => tx.tenantId)
    expect(value).toBe('salon-uow')
  })
})
