import { createHash } from 'node:crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import { z } from 'zod'
import { ConflictError, ForbiddenError, ValidationError } from '../errors/domain-errors'
import { withSerializableTx } from '../serializable-retry/with-serializable-tx'

export type OperationActor = Readonly<{ salonId: string; actorId: string }>
export type EventDraft = {
  eventType: 'agendamento.criado' | 'agendamento.alterado' | 'agendamento.lembrete' | 'atendimento.concluido'
  schemaVersion: 1
  salonId: string
  aggregateType: 'Agendamento'
  aggregateId: string
  occurredAt: Date
  payload: Prisma.InputJsonObject
}
const common = z.object({ salonId: z.string().min(1), agendamentoId: z.string().min(1) }).passthrough()
const schemas = {
  'agendamento.criado': common.extend({ clienteId: z.string().min(1), profissionalId: z.string().min(1), servicoId: z.string().min(1), dataHoraIso: z.iso.datetime(), valorEstimado: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) }),
  'agendamento.alterado': common.extend({ motivo: z.enum(['reagendado', 'cancelado']), novaDataHoraIso: z.iso.datetime().optional() }),
  'agendamento.lembrete': common.extend({ dataHoraIso: z.iso.datetime() }),
  'atendimento.concluido': common.extend({ valorTotal: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), valorGorjeta: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) }),
}

/** JSON canonicalization is also a runtime guard: no Date, undefined, bigint or NaN in durable contracts. */
export function canonicalJSON(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalJSON).join(',')}]`
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJSON((value as Record<string, unknown>)[key])}`).join(',')}}`
  }
  throw new ValidationError('Contrato deve conter somente JSON finito')
}

export function validateEvent(actor: OperationActor, event: EventDraft): void {
  if (!actor.salonId || !actor.actorId) throw new ForbiddenError('Contexto de operação ausente')
  if (event.salonId !== actor.salonId || event.payload.salonId !== actor.salonId || event.payload.agendamentoId !== event.aggregateId) throw new ForbiddenError('Evento fora do contexto da operação')
  if (event.schemaVersion !== 1 || event.aggregateType !== 'Agendamento' || !event.aggregateId || !(event.occurredAt instanceof Date) || !Number.isFinite(event.occurredAt.getTime()) || !schemas[event.eventType]?.safeParse(event.payload).success) throw new ValidationError('Evento de domínio inválido')
  canonicalJSON(event.payload)
}

/** Never opens its own transaction; persistence failures propagate to the caller. */
export async function appendEvents(tx: Prisma.TransactionClient, actor: OperationActor, scope: string, operationId: string, events: readonly EventDraft[]) {
  for (const [eventIndex, event] of events.entries()) {
    validateEvent(actor, event)
    const eventId = createHash('sha256').update(canonicalJSON([actor.salonId, scope, operationId, eventIndex])).digest('hex')
    await tx.domainEventOutbox.create({ data: { ...event, payload: event.payload, eventId, operationScope: scope, operationId, eventIndex } })
  }
}

export type OperationCommand = OperationActor & { operationScope: string; operationId: string; input: Prisma.InputJsonValue }
export type OperationOutcome = { result: Prisma.InputJsonValue; events: readonly EventDraft[] }
export async function executeOperation(
  client: PrismaClient,
  command: OperationCommand,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
  mutate: (tx: Prisma.TransactionClient) => Promise<OperationOutcome>,
): Promise<Prisma.JsonValue> {
  const { salonId, actorId, operationScope, operationId } = command
  if (![salonId, actorId, operationScope, operationId].every(value => typeof value === 'string' && value.trim().length > 0 && value.length <= 300)) throw new ValidationError('Identidade de operação inválida')
  const requestFingerprint = createHash('sha256').update(canonicalJSON(command.input)).digest('hex')
  const key = { salonId, operationScope, operationId }
  // Unique-key races require rollback and a new transaction, never queries on an aborted tx.
  for (let raceAttempt = 0; ; raceAttempt++) {
    try {
      return await withSerializableTx(client, async tx => {
        await authorize(tx) // Mandatory on replay too: authorization may have changed.
        const previous = await tx.idempotentOperation.findUnique({ where: { salonId_operationScope_operationId: key } })
        if (previous) {
          if (previous.actorId !== actorId) throw new ForbiddenError('Recibo pertence a outro ator')
          if (previous.requestFingerprint !== requestFingerprint) throw new ConflictError('Chave reutilizada com outro comando')
          if (previous.result === null) throw new ConflictError('Resultado de operação incompleto')
          return previous.result
        }
        await tx.idempotentOperation.create({ data: { ...key, actorId, requestFingerprint } })
        const outcome = await mutate(tx)
        canonicalJSON(outcome.result)
        if (outcome.result === null) throw new ValidationError('Resultado deve ser um valor JSON não nulo')
        await appendEvents(tx, command, operationScope, operationId, outcome.events)
        await tx.idempotentOperation.update({ where: { salonId_operationScope_operationId: key }, data: { result: outcome.result } })
        return outcome.result as Prisma.JsonValue
      }, { maxAttempts: 5 })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
      if (error.meta?.modelName !== 'IdempotentOperation' || raceAttempt >= 2) throw new ConflictError('Registro único já existe')
    }
  }
}
