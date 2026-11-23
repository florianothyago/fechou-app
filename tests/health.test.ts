import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/health/route'

const mockQueryRaw = vi.fn()

vi.mock('@/lib/db', () => ({
  db: {
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
  },
}))

describe('GET /api/health', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it.each([
    [undefined, undefined, 'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY'],
    [undefined, 'key', 'SUPABASE_URL'],
    ['https://example.com', undefined, 'SUPABASE_SERVICE_ROLE_KEY'],
  ])('produção rejeita configuração ausente', async (url, key, motivo) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SUPABASE_URL', url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', key)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockQueryRaw.mockResolvedValue([])
    const response = await GET()
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ status: 'degraded', database: 'ok', storage: 'error' })
    expect(log).toHaveBeenCalledWith(expect.stringContaining(motivo))
  })

  it('desenvolvimento sem configuração responde ok', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('SUPABASE_URL', undefined)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', undefined)
    mockQueryRaw.mockResolvedValue([])
    expect((await GET()).status).toBe(200)
  })

  it('produção com configuração responde ok', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SUPABASE_URL', 'https://example.com')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
    mockQueryRaw.mockResolvedValue([])
    expect((await GET()).status).toBe(200)
  })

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
