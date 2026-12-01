import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { userByEmail, register, hash } = vi.hoisted(() => ({
  userByEmail: vi.fn(),
  register: vi.fn(),
  hash: vi.fn(),
}))

vi.mock('@/modules/identidade/infrastructure/PrismaIdentidadeRepository', () => ({
  PrismaIdentidadeRepository: class { userByEmail = userByEmail; register = register },
}))
vi.mock('@/modules/identidade/infrastructure/JosePasswordService', () => ({
  identityCrypto: { hash },
}))

describe('limite de tentativas nas rotas de autenticação em produção', () => {
  beforeEach(async () => {
    vi.resetModules()
    vi.resetAllMocks()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('FECHOU_SINGLE_PROCESS_RATE_LIMIT', undefined)
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'))
    userByEmail.mockResolvedValue(null)
    hash.mockResolvedValue('hash')
    const { ConflictError } = await import('@/shared/errors/domain-errors')
    register.mockRejectedValue(new ConflictError('Email ja cadastrado'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it.each([
    ['  chave-dedicada-de-teste  ', 'chave-dedicada-de-teste'],
    ['   ', 'chave-jwt-de-teste'],
  ])('deriva a chave HMAC do segredo dedicado ou, se vazio, do JWT', async (configured, expected) => {
    vi.stubEnv('JWT_SECRET', 'chave-jwt-de-teste')
    vi.stubEnv('FECHOU_RATE_LIMIT_SECRET', configured)
    const policy = await import('@/modules/identidade/domain/IdentityPolicy')
    const chave = vi.spyOn(policy, 'pseudonymizeRateLimitKey')
    try {
      const { POST } = await import('@/app/api/auth/login/route')
      const response = await POST(new Request('https://staging.example.test/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'gestora@example.test', senha: 'senha-ficticia' }),
      }))
      expect(response.status).toBe(401)
      expect(chave).toHaveBeenCalledWith('login', 'gestora@example.test', expected)
    } finally {
      chave.mockRestore()
    }
  })

  it.each([
    { path: 'login', load: () => import('@/app/api/auth/login/route'), rejected: 401, repo: userByEmail },
    { path: 'register', load: () => import('@/app/api/auth/register/route'), rejected: 409, repo: register },
  ])('$path dá 429 com Retry-After e libera após a janela', async ({ path, load, rejected, repo }) => {
    const { POST } = await load()
    const call = (email = 'gestora@example.test') => POST(new Request('https://staging.example.test/api/auth/' + path, {
      method: 'POST',
      body: JSON.stringify({ email, senha: 'Senha-ficticia-123!', nome: 'Gestora', nomeSalao: 'Salão', slug: 'salao' }),
    }))

    for (let attempt = 0; attempt < 5; attempt++) expect((await call()).status).toBe(rejected)
    vi.advanceTimersByTime(1_200)
    const blocked = await call('  GESTORA@EXAMPLE.TEST ')
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBe('899')
    expect(repo).toHaveBeenCalledTimes(5)
    vi.advanceTimersByTime(898_800)
    expect((await call()).status).toBe(rejected)
    expect(repo).toHaveBeenCalledTimes(6)
  })
})
