import { Prisma, type PrismaClient } from '@prisma/client'

export type RetryOptions = {
  maxAttempts?: number
  baseDelayMs?: number
}

export function isSerializableTransactionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const candidate = error as { code?: string; message?: string }
  return candidate.code === 'P2034' || candidate.message?.includes('40001') === true
}

export async function withSerializableRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 3, baseDelayMs = 25 }: RetryOptions = {},
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation()
    } catch (error) {
      if (!isSerializableTransactionError(error) || attempt === maxAttempts) throw error
      if (baseDelayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, baseDelayMs * (2 ** (attempt - 1))))
      }
    }
  }

  throw new Error('Transacao nao concluida')
}

export type TransactionCapableClient<Tx = Prisma.TransactionClient> = {
  $transaction<R>(
    fn: (tx: Tx) => Promise<R>,
    options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
  ): Promise<R>
}

/**
 * Executa uma transação Prisma obrigatoriamente com nível de isolamento Serializable
 * e retry automático para conflitos P2034 / SQLSTATE 40001.
 */
export async function withSerializableTx<T, Tx = Prisma.TransactionClient>(
  client: TransactionCapableClient<Tx> | PrismaClient,
  fn: (tx: Tx) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const txClient = client as TransactionCapableClient<Tx>
  return withSerializableRetry(
    () =>
      txClient.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }),
    options,
  )
}
