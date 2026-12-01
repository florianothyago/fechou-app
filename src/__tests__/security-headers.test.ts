import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../next.config'

describe('Cabeçalhos HTTP do Next.js', () => {
  beforeEach(() => {
    vi.stubEnv('POSTHOG_API_KEY', '')
    vi.stubEnv('POSTHOG_PROJECT_ID', '')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('desabilita a identificação do Next e configura os cabeçalhos em todas as rotas', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const nextConfig = await config(PHASE_PRODUCTION_BUILD, { defaultConfig: {} })

    expect(nextConfig.poweredByHeader).toBe(false)
    expect(await nextConfig.headers?.()).toEqual([
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ])
  })

  it('omite HSTS no servidor de desenvolvimento', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const nextConfig = await config(PHASE_DEVELOPMENT_SERVER, { defaultConfig: {} })
    const rules = await nextConfig.headers?.()

    expect(rules?.[0]?.headers).toContainEqual({ key: 'X-Frame-Options', value: 'DENY' })
    expect(rules?.[0]?.headers).not.toContainEqual(
      expect.objectContaining({ key: 'Strict-Transport-Security' }),
    )
  })
})
