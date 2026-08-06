import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/health/route'

const mockQueryRaw = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
  },
}))

describe('GET /api/health', () => {
  beforeEach(() => vi.clearAllMocks())

  it('retorna ok quando o banco responde', async () => {
    mockQueryRaw.mockResolvedValue([{ '?column?': 1 }])

    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', database: 'ok' })
  })

  it('retorna degraded quando o banco esta indisponivel', async () => {
    mockQueryRaw.mockRejectedValue(new Error('database unavailable'))

    const response = await GET()

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: 'degraded', database: 'error' })
  })
})
