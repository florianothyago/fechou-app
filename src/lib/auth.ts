import { SignJWT, jwtVerify, decodeJwt } from 'jose'
import bcrypt from 'bcryptjs'
import type { Role } from '@/lib/authz'

export const SESSION_COOKIE = 'fechou-session'

export type TokenPurpose = 'session' | 'invite'

export interface SessionPayload {
  userId: string
  salonId: string
  email: string
  role: Role
  profissionalId?: string | null
  purpose?: 'session'
  /** Instante de emissão (segundos), para encerrar sessões depois de trocar a senha. */
  iat?: number
  sessionVersion?: string
}

export interface InviteTokenPayload {
  /** Redefinição de senha pela gestora (D-03): o link troca a senha desse usuário, em vez de criar um novo. */
  redefinirUsuarioId?: string
  sessionVersion?: string
  iat?: number
  convidadoPorId?:string
  salonId: string
  email: string
  profissionalId?: string
  role?: 'profissional' | 'recepcionista'
}

function jwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim()
  if (secret) return new TextEncoder().encode(secret)
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production')
  }
  return new TextEncoder().encode('fechou-development-only-secret')
}

// ── Password ──────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

// ── JWT ───────────────────────────────────────────────────

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase()
}

export async function signToken(payload: SessionPayload): Promise<string> {
  if (payload.userId === 'convite') {
    throw new Error('Use signInviteToken para emitir tokens de convite')
  }
  const normalizedEmail = normalizeAuthEmail(payload.email)
  const jwtPayload: Record<string, unknown> = {
    purpose: 'session',
    sessionVersion: payload.sessionVersion ?? '0',
    userId: payload.userId,
    salonId: payload.salonId,
    email: normalizedEmail,
    role: payload.role,
  }
  if (payload.profissionalId) {
    jwtPayload.profissionalId = payload.profissionalId
  }
  return new SignJWT(jwtPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(jwtSecret())
}

export async function signInviteToken(payload: InviteTokenPayload): Promise<string> {
  if (!payload.salonId || !payload.email || (payload.role !== 'recepcionista' && !payload.profissionalId) || (payload.role === 'recepcionista' && payload.profissionalId)) {
    throw new Error('salonId, email e profissionalId sao obrigatorios para token de convite')
  }
  const normalizedEmail = normalizeAuthEmail(payload.email)
  return new SignJWT({
    ...(payload.convidadoPorId?{convidadoPorId:payload.convidadoPorId}:{}),
    ...(payload.redefinirUsuarioId?{redefinirUsuarioId:payload.redefinirUsuarioId,sessionVersion:payload.sessionVersion}:{}),
    purpose: 'invite',
    userId: 'convite',
    salonId: payload.salonId,
    email: normalizedEmail,
    role: payload.role ?? 'profissional',
    ...(payload.profissionalId ? { profissionalId: payload.profissionalId } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('48h')
    .sign(jwtSecret())
}

export async function verifyToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret())
    if (payload.purpose !== undefined && payload.purpose !== 'session') {
      return null
    }
    const userId = typeof payload.userId === 'string' ? payload.userId : ''
    if (!userId || userId === 'convite') {
      return null
    }
    const salonId = typeof payload.salonId === 'string' ? payload.salonId : ''
    const email = typeof payload.email === 'string' ? payload.email : ''
    const profissionalId = typeof payload.profissionalId === 'string' && payload.profissionalId
      ? payload.profissionalId
      : null
    const explicitRole = payload.role === 'gestor' || payload.role === 'profissional' || payload.role === 'recepcionista' ? payload.role : null
    // Sessões sem papel explícito exigem novo login.
    const role: Role | null = explicitRole
    if (!role) return null

    if (!salonId || !email || typeof payload.sessionVersion !== 'string') return null
    if ((role === 'profissional') !== Boolean(profissionalId)) return null
    return {
      userId,
      sessionVersion: payload.sessionVersion as string,
      salonId,
      email,
      role,
      profissionalId,
      ...(typeof payload.iat === 'number' ? { iat: payload.iat } : {}),
    }
  } catch {
    return null
  }
}

export async function verifyInviteToken(
  token: string, currentDate?:Date
): Promise<InviteTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret(),{algorithms:['HS256'],...(currentDate?{currentDate}:{})})
    const isExplicitInvite = payload.purpose === 'invite'
    const isLegacyInvite = payload.purpose === undefined && payload.userId === 'convite'
    if (!isExplicitInvite && !isLegacyInvite) {
      return null
    }
    if (payload.userId !== 'convite' || (payload.role !== 'profissional' && payload.role !== 'recepcionista')) {
      return null
    }
    const salonId = typeof payload.salonId === 'string' ? payload.salonId : ''
    const email = typeof payload.email === 'string' ? payload.email : ''
    const profissionalId = typeof payload.profissionalId === 'string' ? payload.profissionalId : ''
    if (!salonId || !email || (payload.role === 'profissional' && !profissionalId) || (payload.role === 'recepcionista' && profissionalId)) {
      return null
    }
    return {
      salonId,
      email,
      ...(typeof payload.sessionVersion==='string'?{sessionVersion:payload.sessionVersion}:{}),
      ...(typeof payload.convidadoPorId==='string'?{convidadoPorId:payload.convidadoPorId}:{}),
      ...(typeof payload.redefinirUsuarioId==='string'?{redefinirUsuarioId:payload.redefinirUsuarioId}:{}),
      ...(typeof payload.iat==='number'?{iat:payload.iat}:{}),
      ...(payload.role === 'recepcionista' ? { role: 'recepcionista' as const } : { profissionalId }),
    }
  } catch {
    return null
  }
}

export async function expiredInviteToken(token:string):Promise<InviteTokenPayload|null>{
 try {
  const p=decodeJwt(token)
  if(typeof p.exp!=='number'||!Number.isFinite(p.exp)||p.exp*1000>Date.now()) return null
  return verifyInviteToken(token,new Date(p.exp*1000-1))
 }catch{return null}
}

// ── Helpers para API routes ───────────────────────────────

export function getSalonId(request: Request): string {
  return request.headers.get('x-salon-id') || ''
}

export function getUserId(request: Request): string {
  return request.headers.get('x-user-id') || ''
}

export function getProfissionalId(request: Request): string {
  return request.headers.get('x-profissional-id') || ''
}

export function getUserRole(request: Request): Role | null {
  const role = request.headers.get('x-user-role')
  return role === 'gestor' || role === 'profissional' || role === 'recepcionista' ? role : null
}
