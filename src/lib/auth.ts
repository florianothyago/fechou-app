import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'fechou-dev-secret'
)

export const SESSION_COOKIE = 'fechou-session'

export interface SessionPayload {
  userId: string
  salonId: string
  email: string
  profissionalId?: string | null // null = gestor, string = profissional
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
  }
  if (payload.profissionalId) {
    jwtPayload.profissionalId = payload.profissionalId
  }
  return new SignJWT(jwtPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET)
}

export async function verifyToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET)
    return {
      userId: (payload.userId as string) || '',
      salonId: (payload.salonId as string) || '',
      email: (payload.email as string) || '',
      profissionalId: (payload.profissionalId as string) || null,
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