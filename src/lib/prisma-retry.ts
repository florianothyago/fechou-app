type RetryOptions = {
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
      await new Promise(resolve => setTimeout(resolve, baseDelayMs * (2 ** (attempt - 1))))
    }
  }

  throw new Error('Transacao nao concluida')
}
