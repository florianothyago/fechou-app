import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import type { Role } from '@/lib/authz'

export const SESSION_COOKIE = 'fechou-session'

export interface SessionPayload {
  userId: string
  salonId: string
  email: string
  role: Role
  profissionalId?: string | null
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

export async function signToken(payload: SessionPayload): Promise<string> {
  const jwtPayload: Record<string, unknown> = {
    userId: payload.userId,
    salonId: payload.salonId,
    email: payload.email,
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

export async function verifyToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret())
    const userId = typeof payload.userId === 'string' ? payload.userId : ''
    const salonId = typeof payload.salonId === 'string' ? payload.salonId : ''
    const email = typeof payload.email === 'string' ? payload.email : ''
    const profissionalId = typeof payload.profissionalId === 'string' && payload.profissionalId
      ? payload.profissionalId
      : null
    const explicitRole = payload.role === 'gestor' || payload.role === 'profissional' ? payload.role : null
    // Tokens antigos nao tinham role. A inferencia e aceita apenas com claims estruturais validos.
    const role: Role = explicitRole ?? (profissionalId ? 'profissional' : 'gestor')

    if (!userId || !salonId || !email) return null
    if ((role === 'profissional') !== Boolean(profissionalId)) return null
    return {
      userId,
      salonId,
      email,
      role,
      profissionalId,
    }
  } catch {
    return null
  }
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
  return role === 'gestor' || role === 'profissional' ? role : null
}
