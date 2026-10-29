import { afterEach, describe, expect, it, vi } from 'vitest'

describe('/dev/kit só fora de produção', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

  it('é pública em desenvolvimento', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const { requiredAccess } = await import('@/lib/authz')
    expect(requiredAccess('/dev/kit', 'GET')).toBe('public')
  })

  it('é negada em produção', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { requiredAccess } = await import('@/lib/authz')
    expect(requiredAccess('/dev/kit', 'GET')).toBe('deny')
  })
})
