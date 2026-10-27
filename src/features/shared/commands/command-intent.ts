export type CommandScope = { salonId: string; userId: string }
export type CommandState = 'prepared' | 'sending' | 'uncertain' | 'confirmed' | 'rejected'
export type JsonPrimitive = string | number | boolean | null
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue }
export type CommandPayload = { [key: string]: JsonValue }
export type CommandIntent = {
  version: 1
  scope: Readonly<CommandScope>
  lane: string
  key: string
  payload: Readonly<CommandPayload>
  state: CommandState
}

export interface StoragePort {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export class CommandIntentError extends Error {
  constructor(message: string, readonly code: string) {
    super(message)
    this.name = 'CommandIntentError'
  }
}

const PREFIX = 'fechou:command-intent:v1:'
const KEY_PATTERN = /^[A-Za-z0-9:_-]{1,200}$/
const SENSITIVE = /^(senha|password|cookie|authorization|token|accessToken|jwt|secret|webhookSecret)$/i
const ACTIVE = new Set<CommandState>(['prepared', 'sending', 'uncertain'])
const TERMINAL = new Set<CommandState>(['confirmed', 'rejected'])

function fail(code: string, message: string): never {
  throw new CommandIntentError(message, code)
}

function validateScope(scope: CommandScope): CommandScope {
  if (!scope || typeof scope.salonId !== 'string' || !scope.salonId.trim() || typeof scope.userId !== 'string' || !scope.userId.trim()) {
    fail('invalid-scope', 'salonId and userId are required and must be non-empty strings.')
  }
  return { salonId: scope.salonId, userId: scope.userId }
}

function validateLane(lane: string): string {
  if (typeof lane !== 'string' || !lane.trim()) fail('invalid-lane', 'lane must be a non-empty string.')
  return lane
}

function canonical(value: unknown, ancestors = new Set<object>()): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('invalid-payload', 'Payload numbers must be finite.')
    return JSON.stringify(value)
  }
  if (typeof value !== 'object' || value === undefined) fail('invalid-payload', 'Payload must contain only JSON values.')
  if (ancestors.has(value)) fail('invalid-payload', 'Cyclic payloads are not supported.')
  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      const parts: string[] = []
      for (let index = 0; index < value.length; index += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, index)) fail('invalid-payload', 'Sparse arrays are not JSON payloads.')
        parts.push(canonical(value[index], ancestors))
      }
      if (Reflect.ownKeys(value).some(key => typeof key === 'symbol' || (key !== 'length' && !(typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length)))) {
        fail('invalid-payload', 'Arrays cannot contain custom properties or symbol keys.')
      }
      return `[${parts.join(',')}]`
    }
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) fail('invalid-payload', 'Payload objects must be plain objects.')
    const object = value as Record<string, unknown>
    if (Object.getOwnPropertySymbols(object).length) fail('invalid-payload', 'Symbol keys are not JSON payload fields.')
    const keys = Object.keys(object).sort()
    for (const key of keys) {
      if (SENSITIVE.test(key)) fail('sensitive-field', `Sensitive field name is not allowed: ${key}`)
      if (object[key] === undefined) fail('invalid-payload', 'undefined is not a JSON value.')
    }
    return `{${keys.map(key => `${JSON.stringify(key)}:${canonical(object[key], ancestors)}`).join(',')}}`
  } finally {
    ancestors.delete(value)
  }
}

function cloneFreeze<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(item => cloneFreeze(item))) as T
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      Object.defineProperty(copy, key, { value: cloneFreeze(item), enumerable: true, configurable: false, writable: false })
    }
    return Object.freeze(copy) as T
  }
  return value
}

function snapshot(intent: CommandIntent): CommandIntent {
  return Object.freeze({
    version: 1 as const,
    scope: cloneFreeze({ salonId: intent.scope.salonId, userId: intent.scope.userId }),
    lane: intent.lane,
    key: intent.key,
    payload: cloneFreeze(intent.payload),
    state: intent.state,
  })
}

function scopeLaneKey(scope: CommandScope, lane: string): string {
  return `${PREFIX}${encodeURIComponent(scope.salonId)}:${encodeURIComponent(scope.userId)}:${encodeURIComponent(lane)}`
}

function isState(value: unknown): value is CommandState {
  return value === 'prepared' || value === 'sending' || value === 'uncertain' || value === 'confirmed' || value === 'rejected'
}

function parseRecord(raw: string, scope: CommandScope, lane: string): CommandIntent {
  let record: unknown
  try { record = JSON.parse(raw) } catch { return fail('corrupt-record', 'Stored command intent is invalid JSON; reconcile it before continuing.') }
  if (!record || typeof record !== 'object') return fail('corrupt-record', 'Stored command intent is invalid; reconcile it before continuing.')
  const value = record as Record<string, unknown>
  if (value.version !== 1 || !value.scope || typeof value.scope !== 'object' ||
    (value.scope as Record<string, unknown>).salonId !== scope.salonId ||
    (value.scope as Record<string, unknown>).userId !== scope.userId || value.lane !== lane ||
    typeof value.key !== 'string' || !KEY_PATTERN.test(value.key) || !isState(value.state) ||
    !value.payload || typeof value.payload !== 'object' || Array.isArray(value.payload)) {
    return fail('corrupt-record', 'Stored command intent is incompatible; reconcile it before continuing.')
  }
  const payload = value.payload as CommandPayload
  canonical(payload)
  return snapshot({ version: 1, scope, lane, key: value.key, payload, state: value.state })
}

export class CommandIntentStore {
  private readonly memory = new Map<string, CommandIntent>()
  private readonly lastKeys = new Map<string, string>()
  constructor(private readonly storage?: StoragePort, private readonly newKey: () => string = () => {
    const cryptoApi = globalThis.crypto
    if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') fail('key-generation-unavailable', 'crypto.randomUUID() is required to create command keys.')
    return cryptoApi.randomUUID()
  }) {}

  prepare(scopeInput: CommandScope, laneInput: string, payloadInput: CommandPayload, allowedFields: readonly string[]): CommandIntent {
    const scope = validateScope(scopeInput)
    const lane = validateLane(laneInput)
    if (!payloadInput || typeof payloadInput !== 'object' || Array.isArray(payloadInput)) fail('invalid-payload', 'Payload must be a JSON object.')
    const fields = Object.keys(payloadInput)
    if (fields.some(field => !allowedFields.includes(field))) fail('field-not-allowed', 'Payload contains a field outside the caller allowlist.')
    const canonicalPayload = canonical(payloadInput)
    const id = scopeLaneKey(scope, lane)
    const existing = this.get(scope, lane)
    if (existing && ACTIVE.has(existing.state)) {
      if (canonical(existing.payload) !== canonicalPayload) fail('lane-conflict', 'A pending command with a different payload already occupies this lane.')
      return existing
    }
    const key = this.newKey()
    if (typeof key !== 'string' || !KEY_PATTERN.test(key)) fail('invalid-key', 'Generated command key does not match the server format.')
    if (key === existing?.key || key === this.lastKeys.get(id)) fail('duplicate-key', 'Generated command key repeats the previous key for this lane.')
    const intent = snapshot({ version: 1, scope, lane, key, payload: JSON.parse(canonicalPayload) as CommandPayload, state: 'prepared' })
    try { this.persist(id, intent) } catch (error) {
      fail('persistence-failed', `Could not persist command intent before sending: ${error instanceof Error ? error.message : 'storage error'}`)
    }
    this.memory.set(id, intent)
    this.lastKeys.set(id, key)
    return intent
  }

  get(scopeInput: CommandScope, laneInput: string): CommandIntent | null {
    const scope = validateScope(scopeInput)
    const lane = validateLane(laneInput)
    const id = scopeLaneKey(scope, lane)
    const inMemory = this.memory.get(id)
    if (inMemory) return snapshot(inMemory)
    if (!this.storage) return null
    let raw: string | null
    try { raw = this.storage.getItem(id) } catch (error) {
      fail('storage-read-failed', `Could not read stored command intent: ${error instanceof Error ? error.message : 'storage error'}`)
    }
    if (raw === null) return null
    const loaded = parseRecord(raw, scope, lane)
    const recovered = loaded.state === 'sending' ? snapshot({ ...loaded, state: 'uncertain' }) : loaded
    this.memory.set(id, recovered)
    this.lastKeys.set(id, loaded.key)
    if (recovered.state !== loaded.state) {
      try { this.persist(id, recovered) } catch (error) {
        fail('persistence-failed-uncertain', `Recovered command is uncertain in memory but could not be persisted: ${error instanceof Error ? error.message : 'storage error'}`)
      }
    }
    return snapshot(recovered)
  }

  markSending(scope: CommandScope, lane: string, key: string): CommandIntent {
    return this.transition(scope, lane, key, 'sending', ['prepared', 'uncertain', 'sending'])
  }

  markUncertain(scope: CommandScope, lane: string, key: string): CommandIntent {
    const intent = this.current(scope, lane, key)
    if (intent.state === 'uncertain') return snapshot(intent)
    if (intent.state !== 'sending') fail('invalid-transition', 'Only a sending command can become uncertain.')
    const next = snapshot({ ...intent, state: 'uncertain' })
    const id = scopeLaneKey(validateScope(scope), validateLane(lane))
    this.memory.set(id, next)
    try { this.persist(id, next) } catch (error) { fail('persistence-failed-uncertain', `Could not persist uncertain command state: ${error instanceof Error ? error.message : 'storage error'}`) }
    return snapshot(next)
  }

  confirm(scope: CommandScope, lane: string, key: string) { return this.finish(scope, lane, key, 'confirmed') }
  reject(scope: CommandScope, lane: string, key: string) { return this.finish(scope, lane, key, 'rejected') }

  clearScope(scopeInput: CommandScope): void {
    const scope = validateScope(scopeInput)
    const prefix = `${PREFIX}${encodeURIComponent(scope.salonId)}:${encodeURIComponent(scope.userId)}:`
    for (const id of this.memory.keys()) if (id.startsWith(prefix)) this.memory.delete(id)
    if (!this.storage) return
    try {
      const keys: string[] = []
      for (let index = 0; index < this.storage.length; index += 1) {
        const key = this.storage.key(index)
        if (key?.startsWith(prefix)) keys.push(key)
      }
      for (const key of keys) this.storage.removeItem(key)
    } catch (error) {
      fail('storage-clear-failed', `Could not clear command intents for this scope: ${error instanceof Error ? error.message : 'storage error'}`)
    }
  }

  private transition(scope: CommandScope, lane: string, key: string, state: CommandState, allowed: CommandState[]): CommandIntent {
    const intent = this.current(scope, lane, key)
    if (!allowed.includes(intent.state)) fail('invalid-transition', `Cannot move command from ${intent.state} to ${state}.`)
    if (intent.state === state) return snapshot(intent)
    const next = snapshot({ ...intent, state })
    const id = scopeLaneKey(validateScope(scope), validateLane(lane))
    try { this.persist(id, next) } catch (error) {
      fail('persistence-failed', `Could not persist command state before sending: ${error instanceof Error ? error.message : 'storage error'}`)
    }
    this.memory.set(id, next)
    return snapshot(next)
  }

  private current(scope: CommandScope, lane: string, key: string): CommandIntent {
    const intent = this.get(scope, lane)
    if (!intent || intent.key !== key) fail('stale-key', 'Command key is no longer current for this lane.')
    return intent
  }

  private finish(scope: CommandScope, lane: string, key: string, state: 'confirmed' | 'rejected') {
    const intent = this.current(scope, lane, key)
    if (intent.state === state) return { intent: snapshot(intent), cleanupFailed: this.cleanup(scope, lane) }
    if (!['sending', 'uncertain'].includes(intent.state)) fail('invalid-transition', 'Only a sending or uncertain command can be finalized.')
    const final = snapshot({ ...intent, state })
    const id = scopeLaneKey(validateScope(scope), validateLane(lane))
    this.memory.set(id, final)
    const cleanupFailed = this.cleanup(scope, lane)
    return { intent: snapshot(final), cleanupFailed }
  }

  private cleanup(scope: CommandScope, lane: string): boolean {
    if (!this.storage) return false
    try { this.storage.removeItem(scopeLaneKey(validateScope(scope), validateLane(lane))); return false } catch { return true }
  }

  private persist(id: string, intent: CommandIntent): void {
    if (!this.storage) return
    this.storage.setItem(id, JSON.stringify(intent))
  }
}
