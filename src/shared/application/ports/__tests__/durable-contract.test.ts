import { describe, expect, it, vi } from 'vitest'
import {
  assertJsonValue,
  assertReceiptRoundTrip,
  canonicalJson,
  decodeReceipt,
  encodeReceipt,
  type IDurableOperation,
  type JsonValue,
  type OperationCallbacks,
  type ReceiptCodec,
} from '../IDurableOperation'
import type { IUnitOfWork } from '../IUnitOfWork'

describe('durable JSON contract', () => {
  it('canonicalizes object keys recursively and keeps array order', () => {
    expect(canonicalJson({ z: [2, { b: true, a: 'x' }], a: null })).toBe('{"a":null,"z":[2,{"a":"x","b":true}]}')
  })

  it.each([
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['Date', new Date('2026-01-01T00:00:00.000Z')],
    ['bigint', BigInt(1)],
  ])('rejects %s', (_label, value) => {
    expect(() => assertJsonValue(value)).toThrow(TypeError)
  })

  it('rejects cycles, sparse arrays, symbols, unsafe prototypes and getters without invoking getters', () => {
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    const sparse = new Array(2)
    const symbolKey = { [Symbol('hidden')]: 1 }
    const unsafe = Object.create({ inherited: true }) as object
    const customMap = vi.fn(() => { throw new Error('must not execute') })
    const customArray = Object.setPrototypeOf([1, 2], { map: customMap })
    const getter = vi.fn(() => 1)
    const withGetter = Object.defineProperty({}, 'value', { enumerable: true, get: getter })

    for (const value of [cyclic, sparse, symbolKey, unsafe, customArray, withGetter]) {
      expect(() => canonicalJson(value)).toThrow(TypeError)
    }
    expect(getter).not.toHaveBeenCalled()
    expect(customMap).not.toHaveBeenCalled()
  })

  it('validates codec output, rejects null receipts, and detects lossy round trips', () => {
    const invalidCodec: ReceiptCodec<{ amount: number }> = {
      encode: () => ({ amount: Number.NaN }),
      decode: value => value as { amount: number },
    }
    const lossyCodec: ReceiptCodec<{ amount: number; note: string }> = {
      encode: result => ({ amount: result.amount }),
      decode: value => ({ amount: (value as { amount: number }).amount + 1, note: resultNote }),
    }
    const nullCodec: ReceiptCodec<string | null> = {
      encode: () => null,
      decode: () => null,
    }
    const decodeSpy = vi.fn((value: JsonValue) => value)
    const jsonCodec: ReceiptCodec<JsonValue> = { encode: value => value, decode: decodeSpy }
    const centsResult = Object.freeze({ valorTotal: 12345, valorGorjeta: 250 })
    expect(() => encodeReceipt(invalidCodec, { amount: 1 })).toThrow(TypeError)
    expect(() => assertReceiptRoundTrip(lossyCodec, { amount: 1, note: 'kept' })).toThrow(/does not preserve/)
    expect(() => encodeReceipt(nullCodec, null)).toThrow(/non-null/)
    const mutatingCodec: ReceiptCodec<{ amount: number }> = {
      encode: result => result,
      decode: stored => { const value = stored as { amount: number }; value.amount++; return value },
    }
    const original = { amount: 2000 }
    expect(() => assertReceiptRoundTrip(mutatingCodec, original)).toThrow(/does not preserve/)
    expect(original.amount).toBe(2000)
    const identityCodec: ReceiptCodec<JsonValue> = { encode: value => value, decode: value => value }
    expect(() => decodeReceipt(identityCodec, undefined)).toThrow(TypeError)
    expect(() => decodeReceipt(jsonCodec, null)).toThrow(/non-null/)
    expect(decodeSpy).not.toHaveBeenCalled()
    expect(assertReceiptRoundTrip(jsonCodec, centsResult)).toEqual({ valorTotal: 12345, valorGorjeta: 250 })
    expect(centsResult).toEqual({ valorTotal: 12345, valorGorjeta: 250 })
    expect(decodeSpy).toHaveBeenCalledTimes(1)
  })
})

const resultNote = ''

// Compile-time contract checks. These deliberately avoid any, Prisma and HTTP types.
interface FakeTx { readonly tenant: string }
interface PrismaLike { readonly where: object; readonly $queryRaw: () => Promise<unknown> }
declare const operation: IDurableOperation<FakeTx>
declare const unitOfWork: IUnitOfWork<FakeTx>
declare const command: Parameters<typeof operation.execute>[0]
declare const codec: ReceiptCodec<{ ok: true }>
declare const callbacks: OperationCallbacks<FakeTx, { ok: true }>
if (false) {
  void operation.execute(command, codec, callbacks)
  void unitOfWork.run(async tx => tx.tenant)
  // @ts-expect-error A Prisma-shaped persistence client is not an application Tx port.
  const invalidOperation: IDurableOperation<PrismaLike> = operation
  void invalidOperation
  // @ts-expect-error authorize is mandatory for every durable operation.
  const missingAuthorization: OperationCallbacks<FakeTx, { ok: true }> = { mutate: async () => ({ result: { ok: true }, events: [] }) }
  void missingAuthorization
  // @ts-expect-error command input must be a JSON object, not an arbitrary class instance.
  const invalidCommand: typeof command = { ...command, input: new Date() }
  void invalidCommand
}
