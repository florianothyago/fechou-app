import { createHmac, randomBytes } from 'node:crypto'
import { DomainError, ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'

export class RateLimitExceededError extends DomainError {
  public readonly retryAfterSeconds: number
  constructor(retryAfterSeconds: number, message = 'Muitas tentativas. Tente novamente mais tarde.') {
    super(message, 'RATE_LIMIT_EXCEEDED', 429)
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds))
  }
}

export interface ActiveIdentitySnapshot {
 userId: string
 salonId: string
 profissionalId: string | null
 professionalSalonId: string | null
 professionalActive: boolean | null
}

/** Structural actor contract keeps the domain independent of HTTP modules. */
export interface ActiveIdentityActor {
 userId: string
 salonId: string
 role: 'gestor' | 'profissional'
 profissionalId: string | null
}

/** Pure policy shared by current-session reads and transaction-owned adapters. */
export function assertActiveIdentity(ctx: ActiveIdentityActor, snapshot: ActiveIdentitySnapshot | null): void {
 if (!snapshot || snapshot.userId !== ctx.userId || snapshot.salonId !== ctx.salonId) {
  throw new ForbiddenError('Sessão sem identidade ativa neste salão')
 }

 const isProfessional = snapshot.profissionalId !== null
 if ((isProfessional ? 'profissional' : 'gestor') !== ctx.role || snapshot.profissionalId !== ctx.profissionalId) {
  throw new ForbiddenError('Sessão não corresponde ao papel ou vínculo atual do usuário')
 }

 if (isProfessional && (
  snapshot.professionalSalonId !== ctx.salonId ||
  snapshot.professionalActive !== true
 )) {
  throw new ForbiddenError('Profissional inativa, ausente ou vinculada a outro salão')
 }
}

export function normalizeEmail(raw: unknown): string {
 if (typeof raw !== 'string') throw new ValidationError('Email obrigatorio')
 const normalized = raw.trim().toLowerCase()
 if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
  throw new ValidationError('Email invalido')
 }
 return normalized
}

export interface EmailCollisionGroup {
 normalizedEmail: string
 userIds: string[]
 rawEmails: string[]
}

export function auditEmailCollisions(
 users: ReadonlyArray<{ id: string; email: string }>,
): EmailCollisionGroup[] {
 const byNormalized = new Map<string, { userIds: string[]; rawEmails: string[] }>()
 for (const u of users) {
  const norm = u.email.trim().toLowerCase()
  const entry = byNormalized.get(norm) ?? { userIds: [], rawEmails: [] }
  entry.userIds.push(u.id)
  entry.rawEmails.push(u.email)
  byNormalized.set(norm, entry)
 }
 const collisions: EmailCollisionGroup[] = []
 for (const [normalizedEmail, group] of byNormalized.entries()) {
  if (group.userIds.length > 1) {
   collisions.push({
    normalizedEmail,
    userIds: [...group.userIds],
    rawEmails: [...group.rawEmails],
   })
  }
 }
 return collisions
}

export function pseudonymizeRateLimitKey(
 scope: string,
 identifier: string,
 secret = 'fechou-rate-limit-default-salt',
): string {
 const normalizedId = identifier.trim().toLowerCase()
 const digest = createHmac('sha256', secret).update(`${scope}:${normalizedId}`).digest('hex')
 return `${scope}:${digest}`
}

export function hashRecoveryToken(rawToken: string, secret = 'fechou-recovery-token-salt'): string {
 if (!rawToken || typeof rawToken !== 'string') {
  throw new ValidationError('Token de recuperacao invalido')
 }
 return createHmac('sha256', secret).update(rawToken).digest('hex')
}

export function generateRecoveryTokenPair(
 nowMs: number,
 ttlMs = 30 * 60 * 1000,
 secret = 'fechou-recovery-token-salt',
): { rawToken: string; tokenHash: string; expiresAt: Date } {
 const rawToken = randomBytes(32).toString('base64url')
 const tokenHash = hashRecoveryToken(rawToken, secret)
 return {
  rawToken,
  tokenHash,
  expiresAt: new Date(nowMs + ttlMs),
 }
}

export function validateSlug(slug:string){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new ValidationError('Slug invalido (use apenas letras minusculas, numeros e hifen)')}
export function validateHours(open:number,close:number){if(!Number.isInteger(open)||!Number.isInteger(close)||open<0||close>1440||close<=open)throw new ValidationError('Expediente deve usar minutos inteiros entre 0 e 1440, fechamento após abertura')}
export function validatePassword(password:unknown){if(typeof password!=='string'||password.length<6)throw new ValidationError('Senha deve ter pelo menos 6 caracteres')}
