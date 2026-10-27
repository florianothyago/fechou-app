import { randomUUID } from 'node:crypto'
import type {
  IIdentityRateLimiter,
  IPasswordRecoveryStore,
  RateLimitConsumeInput,
  RateLimitDecision,
  RecoveryTokenRecord,
} from '../application/ports/IIdentidadeRepository'
import {
  generateRecoveryTokenPair,
  hashRecoveryToken,
  pseudonymizeRateLimitKey,
} from '../domain/IdentityPolicy'

export interface InMemoryIdentityRateLimiterOptions {
  clock?: () => number
  secret?: string
  singleProcessDeclared?: boolean
}

interface BucketEntry {
  count: number
  resetAtMs: number
}

export class InMemoryIdentityRateLimiter implements IIdentityRateLimiter {
  public readonly singleProcessDeclared: boolean
  private readonly clock: () => number
  private readonly secret: string
  private readonly buckets = new Map<string, BucketEntry>()

  constructor(options: InMemoryIdentityRateLimiterOptions = {}) {
    this.clock = options.clock ?? (() => Date.now())
    this.secret = options.secret ?? 'fechou-rate-limit-default-salt'
    this.singleProcessDeclared =
      options.singleProcessDeclared ?? process.env.FECHOU_SINGLE_PROCESS_RATE_LIMIT === 'true'
  }

  async consume(input: RateLimitConsumeInput): Promise<RateLimitDecision> {
    const now = this.clock()
    const bucketKey = pseudonymizeRateLimitKey(input.scope, input.key, this.secret)
    const current = this.buckets.get(bucketKey)

    if (!current || now >= current.resetAtMs) {
      const resetAtMs = now + input.windowMs
      this.buckets.set(bucketKey, { count: 1, resetAtMs })
      return {
        allowed: true,
        remaining: Math.max(0, input.maxAttempts - 1),
        retryAfterSeconds: 0,
      }
    }

    if (current.count >= input.maxAttempts) {
      const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAtMs - now) / 1000))
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      }
    }

    current.count += 1
    return {
      allowed: true,
      remaining: Math.max(0, input.maxAttempts - current.count),
      retryAfterSeconds: 0,
    }
  }

  async reset(scope: string, key: string): Promise<void> {
    const bucketKey = pseudonymizeRateLimitKey(scope, key, this.secret)
    this.buckets.delete(bucketKey)
  }

  inspectKeys(): string[] {
    return Array.from(this.buckets.keys())
  }
}

export class InMemoryPasswordRecoveryStore implements IPasswordRecoveryStore {
  private readonly byHash = new Map<string, RecoveryTokenRecord>()

  async save(record: RecoveryTokenRecord): Promise<void> {
    this.byHash.set(record.tokenHash, { ...record })
  }

  async consumeByHash(tokenHash: string, now: Date): Promise<RecoveryTokenRecord | null> {
    const existing = this.byHash.get(tokenHash)
    if (!existing) return null
    if (existing.usedAt !== null) return null
    if (now.getTime() >= existing.expiresAt.getTime()) return null
    const consumed: RecoveryTokenRecord = { ...existing, usedAt: now }
    this.byHash.set(tokenHash, consumed)
    return consumed
  }

  inspectRecord(tokenHash: string): RecoveryTokenRecord | null {
    const r = this.byHash.get(tokenHash)
    return r ? { ...r } : null
  }
}

export async function prepareSingleUseRecoveryToken(
  store: IPasswordRecoveryStore,
  input: {
    userId: string
    salonId: string
    nowMs?: number
    ttlMs?: number
    secret?: string
  },
): Promise<{ rawToken: string; record: RecoveryTokenRecord }> {
  const nowMs = input.nowMs ?? Date.now()
  const { rawToken, tokenHash, expiresAt } = generateRecoveryTokenPair(
    nowMs,
    input.ttlMs,
    input.secret,
  )
  const record: RecoveryTokenRecord = {
    id: randomUUID(),
    userId: input.userId,
    salonId: input.salonId,
    tokenHash,
    expiresAt,
    usedAt: null,
  }
  await store.save(record)
  return { rawToken, record }
}

export async function verifyAndConsumeRecoveryToken(
  store: IPasswordRecoveryStore,
  rawToken: string,
  options: { now?: Date; secret?: string } = {},
): Promise<RecoveryTokenRecord | null> {
  const tokenHash = hashRecoveryToken(rawToken, options.secret)
  return store.consumeByHash(tokenHash, options.now ?? new Date())
}
