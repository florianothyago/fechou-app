import { describe, expect, it, vi } from 'vitest'
import { UnauthorizedError, ValidationError } from '@/shared/errors/domain-errors'
import {
  auditEmailCollisions,
  InMemoryIdentityRateLimiter,
  InMemoryPasswordRecoveryStore,
  normalizeEmail,
  prepareSingleUseRecoveryToken,
  pseudonymizeRateLimitKey,
  RateLimitExceededError,
  verifyAndConsumeRecoveryToken,
} from '@/modules/identidade'
import { IdentidadeUseCases } from '@/modules/identidade/application/use-cases/IdentidadeUseCases'
import type {
  IIdentidadeRepository,
  IIdentityCrypto,
} from '@/modules/identidade/application/ports/IIdentidadeRepository'

describe('CID-C: Controles de conta, normalização de email e prevenção de abuso', () => {
  it('normaliza emails (trim + lowercase) e audita colisões legadas sem fundir registros', () => {
    expect(normalizeEmail('  Gestora.Maria@Salao.COM  ')).toBe('gestora.maria@salao.com')
    expect(() => normalizeEmail('   ')).toThrow(ValidationError)
    expect(() => normalizeEmail('email-invalido')).toThrow(ValidationError)

    const collisions = auditEmailCollisions([
      { id: 'u1', email: 'Maria@Salao.com' },
      { id: 'u2', email: '  maria@salao.com ' },
      { id: 'u3', email: 'outra@salao.com' },
    ])

    expect(collisions).toEqual([
      {
        normalizedEmail: 'maria@salao.com',
        userIds: ['u1', 'u2'],
        rawEmails: ['Maria@Salao.com', '  maria@salao.com '],
      },
    ])
  })

  it('usa chaves pseudonimizadas, clock injetado e Retry-After no rate limiter', async () => {
    let nowMs = 1_700_000_000_000
    const limiter = new InMemoryIdentityRateLimiter({
      clock: () => nowMs,
      secret: 'test-hmac-secret',
      singleProcessDeclared: true,
    })

    expect(limiter.singleProcessDeclared).toBe(true)

    const d1 = await limiter.consume({
      scope: 'login',
      key: '  Maria@Salao.com ',
      maxAttempts: 2,
      windowMs: 60_000,
    })
    expect(d1).toEqual({ allowed: true, remaining: 1, retryAfterSeconds: 0 })

    // Raw email never appears in bucket keys
    const storedKeys = limiter.inspectKeys()
    expect(storedKeys).toHaveLength(1)
    expect(storedKeys[0]).not.toContain('maria@salao.com')
    expect(storedKeys[0]).toBe(
      pseudonymizeRateLimitKey('login', 'maria@salao.com', 'test-hmac-secret'),
    )

    const d2 = await limiter.consume({
      scope: 'login',
      key: 'maria@salao.com',
      maxAttempts: 2,
      windowMs: 60_000,
    })
    expect(d2).toEqual({ allowed: true, remaining: 0, retryAfterSeconds: 0 })

    nowMs += 15_200
    const d3 = await limiter.consume({
      scope: 'login',
      key: 'MARIA@SALAO.COM',
      maxAttempts: 2,
      windowMs: 60_000,
    })
    expect(d3).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 45 })

    // After window expires, resets automatically
    nowMs += 45_000
    const d4 = await limiter.consume({
      scope: 'login',
      key: 'maria@salao.com',
      maxAttempts: 2,
      windowMs: 60_000,
    })
    expect(d4).toEqual({ allowed: true, remaining: 1, retryAfterSeconds: 0 })
  })

  it('limpa entradas expiradas mesmo quando as chaves não voltam a ser usadas', async () => {
    let now = 0
    const limiter = new InMemoryIdentityRateLimiter({ clock: () => now })
    const consume = (key: string, windowMs: number) =>
      limiter.consume({ scope: 'login', key, maxAttempts: 1, windowMs })

    await consume('expirada@example.test', 60_000)
    await consume('ativa@example.test', 120_000)
    now = 60_000
    await consume('nova@example.test', 60_000)

    expect(limiter.inspectKeys()).toHaveLength(2)
    expect(limiter.inspectKeys()).not.toContain(
      pseudonymizeRateLimitKey('login', 'expirada@example.test'),
    )
    expect((await consume('ativa@example.test', 120_000)).allowed).toBe(false)
  })

  it('recusa novas chaves no teto e preserva as travas até a janela expirar', async () => {
    let now = 0
    const limiter = new InMemoryIdentityRateLimiter({ clock: () => now, maxEntries: 2 })
    const consume = (key: string) =>
      limiter.consume({ scope: 'login', key, maxAttempts: 1, windowMs: 60_000 })

    expect((await consume('a@example.test')).allowed).toBe(true)
    expect((await consume('b@example.test')).allowed).toBe(true)
    expect(await consume('c@example.test')).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 60 })
    expect((await consume('a@example.test')).allowed).toBe(false)
    expect(limiter.inspectKeys()).toHaveLength(2)
    now = 60_000
    expect((await consume('c@example.test')).allowed).toBe(true)
    expect(limiter.inspectKeys()).toHaveLength(1)
  })

  it('integra normalização e rate limiter no login e limpa contador após sucesso', async () => {
    let nowMs = 1_700_000_000_000
    const limiter = new InMemoryIdentityRateLimiter({
      clock: () => nowMs,
      secret: 'test-secret',
      singleProcessDeclared: true,
    })

    const repo = {
      userByEmail: vi.fn().mockResolvedValue({
        id: 'u1',
        salonId: 's1',
        nome: 'Maria',
        email: 'maria@salao.com',
        senha: 'hashed-password',
        papel: 'gestor',
        profissionalId: null,
        profissional: null,
      }),
    } as unknown as IIdentidadeRepository

    const crypto: IIdentityCrypto = {
      hash: vi.fn().mockResolvedValue('hashed-password'),
      verify: vi.fn().mockResolvedValue(false),
      signSession: vi.fn().mockResolvedValue('jwt-session'),
      signInvite: vi.fn().mockResolvedValue('jwt-invite'),
      verifyInvite: vi.fn().mockResolvedValue(null),
    }

    const useCases = new IdentidadeUseCases(repo, crypto, limiter)

    for (let i = 0; i < 5; i += 1) {
      await expect(
        useCases.login({ email: '  MARIA@Salao.com ', senha: 'wrong' }),
      ).rejects.toThrow(UnauthorizedError)
    }

    expect(repo.userByEmail).toHaveBeenCalledWith('maria@salao.com')

    await expect(
      useCases.login({ email: 'maria@salao.com', senha: 'wrong' }),
    ).rejects.toThrow(RateLimitExceededError)

    // Advance window and succeed -> resets limiter
    nowMs += 15 * 60 * 1000 + 1
    vi.mocked(crypto.verify).mockResolvedValueOnce(true)
    const ok = await useCases.login({ email: '  Maria@Salao.com ', senha: 'correct' })
    expect(ok.body.ok).toBe(true)
    expect(limiter.inspectKeys()).toHaveLength(0)
  })

  it('prepara e consome token de recuperação de uso único armazenado apenas como hash (sem envio de email falso)', async () => {
    const store = new InMemoryPasswordRecoveryStore()
    const nowMs = 1_700_000_000_000

    const { rawToken, record } = await prepareSingleUseRecoveryToken(store, {
      userId: 'user-1',
      salonId: 'salon-1',
      nowMs,
      ttlMs: 10 * 60 * 1000,
      secret: 'recovery-secret',
    })

    expect(rawToken).toBeTruthy()
    expect(record.tokenHash).not.toBe(rawToken)
    expect(store.inspectRecord(record.tokenHash)?.usedAt).toBeNull()

    // First consumption within TTL succeeds
    const consumed = await verifyAndConsumeRecoveryToken(store, rawToken, {
      now: new Date(nowMs + 60_000),
      secret: 'recovery-secret',
    })
    expect(consumed?.userId).toBe('user-1')
    expect(consumed?.usedAt).toEqual(new Date(nowMs + 60_000))

    // Second consumption of same token fails (single-use)
    const replay = await verifyAndConsumeRecoveryToken(store, rawToken, {
      now: new Date(nowMs + 61_000),
      secret: 'recovery-secret',
    })
    expect(replay).toBeNull()

    // Expired token fails
    const expiredPrep = await prepareSingleUseRecoveryToken(store, {
      userId: 'user-2',
      salonId: 'salon-1',
      nowMs,
      ttlMs: 60_000,
      secret: 'recovery-secret',
    })
    const expiredResult = await verifyAndConsumeRecoveryToken(store, expiredPrep.rawToken, {
      now: new Date(nowMs + 60_000),
      secret: 'recovery-secret',
    })
    expect(expiredResult).toBeNull()
  })
})
