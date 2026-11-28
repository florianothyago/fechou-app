/** JSON that may be stored in a durable operation receipt or event payload. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject

export interface JsonObject {
  readonly [key: string]: JsonValue
}

export interface OperationIdentity {
  readonly salonId: string
  readonly actorId: string
  readonly operationScope: string
  readonly operationId: string
}

export interface DurableCommand extends OperationIdentity {
  readonly input: JsonObject
}

export type EventType =
  | 'repasse.registrado'
  | 'despesa.lancada'
  | 'caixa.fechado'
  | 'mensagem.status'
  | 'notificacao.nova'
  | 'notificacao.lida'
  | 'lista-espera.vaga'
  | 'agendamento.confirmado'
  | 'agendamento.criado'
  | 'agendamento.alterado'
  | 'agendamento.lembrete'
  | 'atendimento.concluido'
  | 'atendimento.chegada'
  | 'atendimento.iniciado'
  | 'agendamento.nao-compareceu'

export interface DomainEventDraft {
  readonly eventType: EventType
  readonly schemaVersion: 1
  readonly salonId: string
  readonly aggregateType: 'Ledger' | 'Despesa' | 'FechamentoCaixa' | 'Agendamento' | 'NotificacaoEquipe' | 'MensagemDisparo' | 'ListaEspera'
  readonly aggregateId: string
  /** Technical instant; never a civil wall-clock value relabeled as an instant. */
  readonly occurredAt: Date
  readonly payload: JsonObject
}

export interface ReceiptCodec<R> {
  encode(result: R): JsonValue
  decode(stored: JsonValue): R
}

export interface OperationOutcome<R> {
  readonly result: R
  readonly events: readonly DomainEventDraft[]
}

export interface OperationCallbacks<Tx, R> {
  authorize(tx: Tx): Promise<void>
  mutate(tx: Tx): Promise<OperationOutcome<R>>
  /** Chamado após gravar uma operação nova. O retorno de um recibo existente não chama este callback. */
  onCommitted?(): void
}

export interface IDurableOperation<Tx> {
  execute<R>(
    command: DurableCommand,
    codec: ReceiptCodec<R>,
    callbacks: OperationCallbacks<Tx, R>,
  ): Promise<R>
}

export interface Clock {
  now(): Date
}

/**
 * Validates untrusted runtime values against the JSON contract. It inspects
 * property descriptors so accessors are rejected without running getters.
 */
export function assertJsonValue(value: unknown): asserts value is JsonValue {
  const active = new Set<object>()

  const visit = (current: unknown): void => {
    if (current === null || typeof current === 'string' || typeof current === 'boolean') return
    if (typeof current === 'number' && Number.isFinite(current)) return
    if (typeof current !== 'object') throw new TypeError('Value is not finite JSON data')
    if (active.has(current)) throw new TypeError('JSON data cannot contain cycles')
    active.add(current)

    if (Array.isArray(current)) {
      if (Reflect.getPrototypeOf(current) !== Array.prototype) throw new TypeError('JSON arrays require the standard array prototype')
      const keys = Reflect.ownKeys(current)
      const length = current.length
      if (keys.length !== length + 1 || !keys.includes('length')) {
        throw new TypeError('JSON arrays cannot be sparse or have extra properties')
      }
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(current, String(index))
        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          throw new TypeError('JSON arrays require enumerable data elements')
        }
        visit(descriptor.value)
      }
    } else {
      const prototype = Reflect.getPrototypeOf(current)
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError('JSON objects must have a plain or null prototype')
      }
      for (const key of Reflect.ownKeys(current)) {
        if (typeof key !== 'string') throw new TypeError('JSON objects cannot contain symbol keys')
        const descriptor = Object.getOwnPropertyDescriptor(current, key)
        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          throw new TypeError('JSON objects require enumerable data properties')
        }
        visit(descriptor.value)
      }
    }

    active.delete(current)
  }

  visit(value)
}

/** Stable key ordering for fingerprints and equality checks. */
export function canonicalJson(value: unknown): string {
  assertJsonValue(value)
  const serialize = (current: JsonValue): string => {
    if (current === null || typeof current !== 'object') return JSON.stringify(current)
    if (Array.isArray(current)) return `[${current.map(serialize).join(',')}]`
    const object = current as JsonObject
    return `{${Object.keys(object).sort().map(key => `${JSON.stringify(key)}:${serialize(object[key])}`).join(',')}}`
  }
  return serialize(value)
}

/** Encode and validate before persisting a receipt. */
export function encodeReceipt<R>(codec: ReceiptCodec<R>, result: R): JsonValue {
  const stored = codec.encode(result)
  assertJsonValue(stored)
  if (stored === null) throw new TypeError('Receipt result must be non-null JSON')
  return stored
}

/** Decode only a validated persisted JSON value. */
export function decodeReceipt<R>(codec: ReceiptCodec<R>, stored: unknown): R {
  assertJsonValue(stored)
  if (stored === null) throw new TypeError('Persisted receipt result must be non-null JSON')
  return codec.decode(stored)
}

/** Ensure encode → decode → encode produces a stable canonical JSON value. */
export function assertReceiptRoundTrip<R>(codec: ReceiptCodec<R>, result: R): JsonValue {
  const stored = encodeReceipt(codec, result)
  const original = canonicalJson(stored)
  // Decode a detached copy so a mutating decoder cannot change the baseline.
  const decoded = decodeReceipt(codec, JSON.parse(original) as JsonValue)
  const encodedAgain = encodeReceipt(codec, decoded)
  if (original !== canonicalJson(encodedAgain)) {
    throw new TypeError('Receipt codec does not preserve its encoded result')
  }
  return stored
}
