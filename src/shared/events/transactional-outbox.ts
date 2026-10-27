import { type Prisma, type PrismaClient } from '@prisma/client'
import {
  appendEvents,
  canonicalJSON,
  executeLegacyOperation,
  PrismaOperationRunner,
  validateEvent,
  type EventDraft,
  type OperationActor,
} from '@/shared/infrastructure/operations/PrismaOperationRunner'

export { appendEvents, canonicalJSON, PrismaOperationRunner, validateEvent }
export type { EventDraft, OperationActor }

export type OperationCommand = OperationActor & {
  operationScope: string
  operationId: string
  input: Prisma.InputJsonValue
}

export type OperationOutcome = {
  result: Prisma.InputJsonValue
  events: readonly EventDraft[]
}

export async function executeOperation(
  client: PrismaClient,
  command: OperationCommand,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
  mutate: (tx: Prisma.TransactionClient) => Promise<OperationOutcome>,
): Promise<Prisma.JsonValue> {
  return executeLegacyOperation(client, command, authorize, mutate)
}
