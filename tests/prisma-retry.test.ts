import { describe, expect, it } from 'vitest'
import { isSerializableTransactionError, withSerializableRetry } from '@/lib/prisma-retry'

describe('withSerializableRetry', () => {
  it('reconhece P2034 e SQLSTATE 40001', () => {
    expect(isSerializableTransactionError({ code: 'P2034' })).toBe(true)
    expect(isSerializableTransactionError(new Error('SQLSTATE 40001'))).toBe(true)
    expect(isSerializableTransactionError({ code: 'P2025' })).toBe(false)
  })

  it('repete transacoes serializaveis e retorna o resultado', async () => {
    let attempts = 0

    const result = await withSerializableRetry(async () => {
      attempts += 1
      if (attempts < 3) throw { code: 'P2034' }
      return 'ok'
    }, { baseDelayMs: 0 })

    expect(result).toBe('ok')
    expect(attempts).toBe(3)
  })
})
