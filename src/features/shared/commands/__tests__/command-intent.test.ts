import { describe, expect, it } from 'vitest'
import { CommandIntentError, CommandIntentStore, type StoragePort } from '../command-intent'

class MemoryStorage implements StoragePort {
  readonly values = new Map<string, string>()
  failSet = false
  failRemove = false
  failGet = false
  get length() { return this.values.size }
  key(index: number) { return [...this.values.keys()][index] ?? null }
  getItem(key: string) { if (this.failGet) throw new Error('unavailable'); return this.values.get(key) ?? null }
  setItem(key: string, value: string) { if (this.failSet) throw new Error('quota'); this.values.set(key, value) }
  removeItem(key: string) { if (this.failRemove) throw new Error('locked'); this.values.delete(key) }
}

const scope = { salonId: 'salon:1', userId: 'user/1' }
const payload = { amount: 30, note: 'cash' }
const fields = ['amount', 'note']
const createStore = (storage?: StoragePort) => {
  let next = 0
  return new CommandIntentStore(storage, () => `key-${++next}`)
}
const errCode = (run: () => unknown, code: string) => {
  try { run(); throw new Error('expected operation to throw') } catch (error) {
    expect(error).toBeInstanceOf(CommandIntentError)
    expect((error as CommandIntentError).code).toBe(code)
  }
}

describe('CommandIntentStore', () => {
  it('clones and freezes caller input, reuses canonical payload on retry, and preserves array order', () => {
    const store = createStore()
    const original = { amount: 30, meta: { memo: 'x' }, list: [1, 2] }
    const first = store.prepare(scope, 'financeiro:pagar:profissional-1', original, ['amount', 'meta', 'list'])
    original.amount = 99
    original.meta.memo = 'edited'
    const reordered = store.prepare(scope, 'financeiro:pagar:profissional-1', { list: [1, 2], meta: { memo: 'x' }, amount: 30 }, ['amount', 'meta', 'list'])
    expect(reordered.key).toBe(first.key)
    expect(reordered.payload).toEqual({ amount: 30, meta: { memo: 'x' }, list: [1, 2] })
    expect(Object.isFrozen(reordered.payload)).toBe(true)
    expect(Object.isFrozen(reordered.payload.meta)).toBe(true)
    errCode(() => store.prepare(scope, 'financeiro:pagar:profissional-1', { list: [2, 1], meta: { memo: 'x' }, amount: 30 }, ['amount', 'meta', 'list']), 'lane-conflict')
    const returned = store.get(scope, 'financeiro:pagar:profissional-1')!
    try { (returned.payload as { amount: number }).amount = 4 } catch { /* frozen in strict mode */ }
    expect(store.get(scope, 'financeiro:pagar:profissional-1')?.payload.amount).toBe(30)
  })

  it('preserves an own __proto__ JSON field in its immutable snapshot and fingerprint', () => {
    const store = createStore()
    const input = JSON.parse('{"__proto__":{"safe":true},"amount":30}') as Record<string, unknown>
    const first = store.prepare(scope, 'proto-lane', input as never, ['__proto__', 'amount'])
    expect(Object.prototype.hasOwnProperty.call(first.payload, '__proto__')).toBe(true)
    expect((first.payload as Record<string, unknown>)['__proto__']).toEqual({ safe: true })
    const reordered = JSON.parse('{"amount":30,"__proto__":{"safe":true}}')
    expect(store.prepare(scope, 'proto-lane', reordered, ['__proto__', 'amount']).key).toBe(first.key)
  })

  it('recovers sending as uncertain after reload and blocks a changed payload', () => {
    const storage = new MemoryStorage()
    const firstStore = createStore(storage)
    const first = firstStore.prepare(scope, 'lane', payload, fields)
    firstStore.markSending(scope, 'lane', first.key)
    const reloaded = createStore(storage)
    expect(reloaded.get(scope, 'lane')).toMatchObject({ key: first.key, payload, state: 'uncertain' })
    errCode(() => reloaded.prepare(scope, 'lane', { amount: 31, note: 'cash' }, fields), 'lane-conflict')
    expect(reloaded.prepare(scope, 'lane', payload, fields).key).toBe(first.key)
  })

  it('creates distinct keys after terminal states and rejects stale responses', () => {
    const store = createStore()
    const first = store.prepare(scope, 'lane', payload, fields)
    store.markSending(scope, 'lane', first.key)
    expect(store.confirm(scope, 'lane', first.key)).toMatchObject({ intent: { state: 'confirmed' }, cleanupFailed: false })
    const second = store.prepare(scope, 'lane', payload, fields)
    expect(second.key).not.toBe(first.key)
    errCode(() => store.confirm(scope, 'lane', first.key), 'stale-key')
    store.markSending(scope, 'lane', second.key)
    expect(store.reject(scope, 'lane', second.key).intent.state).toBe('rejected')
    const third = store.prepare(scope, 'lane', payload, fields)
    expect(third.key).not.toBe(second.key)
  })

  it('isolates scopes and clears only the selected exact scope', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const otherSalon = { salonId: 'salon:2', userId: scope.userId }
    const otherUser = { salonId: scope.salonId, userId: 'user:2' }
    store.prepare(scope, 'lane', payload, fields)
    store.prepare(otherSalon, 'lane', payload, fields)
    store.prepare(otherUser, 'lane', payload, fields)
    storage.setItem('external:key', 'preserve')
    store.clearScope(scope)
    expect(store.get(scope, 'lane')).toBeNull()
    expect(store.get(otherSalon, 'lane')).not.toBeNull()
    expect(store.get(otherUser, 'lane')).not.toBeNull()
    expect(storage.getItem('external:key')).toBe('preserve')
  })

  it('rejects invalid JSON values, sensitive names, and fields outside allowlist', () => {
    const store = createStore()
    errCode(() => store.prepare(scope, 'undefined', { a: undefined } as never, ['a']), 'invalid-payload')
    errCode(() => store.prepare(scope, 'nan', { a: Number.NaN }, ['a']), 'invalid-payload')
    errCode(() => store.prepare(scope, 'date', { a: new Date() } as never, ['a']), 'invalid-payload')
    errCode(() => store.prepare(scope, 'sensitive', { nested: { AccessToken: 'x' } }, ['nested']), 'sensitive-field')
    errCode(() => store.prepare(scope, 'not-allowed', { amount: 1, extra: 2 }, ['amount']), 'field-not-allowed')
    const cycle: Record<string, unknown> = {}; cycle.self = cycle
    errCode(() => store.prepare(scope, 'cycle', cycle as never, ['self']), 'invalid-payload')
    const sparse = new Array(2); sparse[1] = 'x'
    errCode(() => store.prepare(scope, 'sparse', { list: sparse }, ['list']), 'invalid-payload')
    expect(store.get(scope, 'sparse')).toBeNull()
    const withSymbol = Object.assign({ value: 1 }, { [Symbol('private')]: true })
    errCode(() => store.prepare(scope, 'symbol', withSymbol, ['value']), 'invalid-payload')
    const storage = new MemoryStorage()
    const hydrateStore = createStore(storage)
    const key = 'fechou:command-intent:v1:salon%3A1:user%2F1:bad'
    storage.setItem(key, '{broken')
    errCode(() => hydrateStore.get(scope, 'bad'), 'corrupt-record')
  })

  it('does not persist or permit sending if initial storage write fails', () => {
    const storage = new MemoryStorage(); storage.failSet = true
    const store = createStore(storage)
    errCode(() => store.prepare(scope, 'lane', payload, fields), 'persistence-failed')
  })

  it('keeps a known confirmation when pending storage cleanup fails', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const intent = store.prepare(scope, 'lane', payload, fields)
    store.markSending(scope, 'lane', intent.key)
    storage.failRemove = true
    expect(store.confirm(scope, 'lane', intent.key)).toMatchObject({ intent: { state: 'confirmed', key: intent.key }, cleanupFailed: true })
    expect(store.get(scope, 'lane')?.state).toBe('confirmed')
    expect(createStore(storage).get(scope, 'lane')?.state).toBe('uncertain')
    storage.failRemove = false
    expect(store.confirm(scope, 'lane', intent.key)).toMatchObject({ intent: { state: 'confirmed' }, cleanupFailed: false })
    expect(createStore(storage).get(scope, 'lane')).toBeNull()
  })

  it('returns cleanup failure again when idempotent terminal confirmation cannot remove a stale record', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const intent = store.prepare(scope, 'cleanup', payload, fields)
    store.markSending(scope, 'cleanup', intent.key)
    storage.failRemove = true
    expect(store.confirm(scope, 'cleanup', intent.key).cleanupFailed).toBe(true)
    expect(store.confirm(scope, 'cleanup', intent.key).cleanupFailed).toBe(true)
  })

  it('preserves in-memory uncertainty if persistence fails and supports memory-only use', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const intent = store.prepare(scope, 'lane', payload, fields)
    store.markSending(scope, 'lane', intent.key)
    storage.failSet = true
    errCode(() => store.markUncertain(scope, 'lane', intent.key), 'persistence-failed-uncertain')
    expect(store.get(scope, 'lane')).toMatchObject({ state: 'uncertain', key: intent.key })
    const memoryOnly = createStore()
    const pure = memoryOnly.prepare(scope, 'only-memory', payload, fields)
    expect(memoryOnly.get(scope, 'only-memory')?.key).toBe(pure.key)
  })

  it('enforces transitions and current-key checks', () => {
    const store = createStore()
    const intent = store.prepare(scope, 'lane', payload, fields)
    errCode(() => store.confirm(scope, 'lane', intent.key), 'invalid-transition')
    errCode(() => store.markSending(scope, 'lane', 'stale'), 'stale-key')
    store.markSending(scope, 'lane', intent.key)
    expect(store.markSending(scope, 'lane', intent.key).state).toBe('sending')
    expect(store.markUncertain(scope, 'lane', intent.key).state).toBe('uncertain')
    expect(store.markSending(scope, 'lane', intent.key).state).toBe('sending')
  })

  it('rejects a repeated key after a terminal intent without replacing it', () => {
    let generated = 'same-key'
    const store = new CommandIntentStore(undefined, () => generated)
    const first = store.prepare(scope, 'repeat', payload, fields)
    store.markSending(scope, 'repeat', first.key)
    store.confirm(scope, 'repeat', first.key)
    errCode(() => store.prepare(scope, 'repeat', payload, fields), 'duplicate-key')
    expect(store.get(scope, 'repeat')?.key).toBe(first.key)
    generated = 'different-key'
    expect(store.prepare(scope, 'repeat', payload, fields).key).toBe('different-key')
  })

  it('types storage read errors and retains uncertain memory when recovery persistence fails', () => {
    const readFail = new MemoryStorage(); readFail.failGet = true
    errCode(() => createStore(readFail).get(scope, 'missing'), 'storage-read-failed')

    const storage = new MemoryStorage()
    const original = createStore(storage)
    const intent = original.prepare(scope, 'recover', payload, fields)
    original.markSending(scope, 'recover', intent.key)
    storage.failSet = true
    const reloaded = createStore(storage)
    errCode(() => reloaded.get(scope, 'recover'), 'persistence-failed-uncertain')
    expect(reloaded.get(scope, 'recover')).toMatchObject({ key: intent.key, state: 'uncertain' })
  })

  it('does not change prepared in memory if marking sending cannot persist', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const intent = store.prepare(scope, 'mark-failure', payload, fields)
    storage.failSet = true
    errCode(() => store.markSending(scope, 'mark-failure', intent.key), 'persistence-failed')
    expect(store.get(scope, 'mark-failure')?.state).toBe('prepared')
  })

  it('does not let clearScope prefix match a different encoded scope', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const exact = { salonId: 'a', userId: 'b:c' }
    const neighbor = { salonId: 'a:b', userId: 'c' }
    store.prepare(exact, 'lane', payload, fields)
    store.prepare(neighbor, 'lane', payload, fields)
    store.clearScope(exact)
    expect(store.get(exact, 'lane')).toBeNull()
    expect(store.get(neighbor, 'lane')).not.toBeNull()
  })

  it('rejects persisted records with incompatible version or scope without deleting them', () => {
    const storage = new MemoryStorage()
    const store = createStore(storage)
    const prefix = 'fechou:command-intent:v1:salon%3A1:user%2F1:'
    storage.setItem(`${prefix}version`, JSON.stringify({ version: 2 }))
    storage.setItem(`${prefix}scope`, JSON.stringify({ version: 1, scope: { salonId: 'elsewhere', userId: scope.userId }, lane: 'scope', key: 'old', payload, state: 'prepared' }))
    errCode(() => store.get(scope, 'version'), 'corrupt-record')
    errCode(() => store.get(scope, 'scope'), 'corrupt-record')
    expect(storage.getItem(`${prefix}version`)).not.toBeNull()
    expect(storage.getItem(`${prefix}scope`)).not.toBeNull()
  })
})
