import { ForbiddenError, UnauthorizedError } from '../errors/domain-errors'

export type TenantRole = 'gestor' | 'profissional'

export interface TenantRequestContext {
  salonId: string
  userId: string
  role: TenantRole
  profissionalId: string | null
}

type HeadersLike = {
  get(name: string): string | null
}

type RequestLike = {
  headers: HeadersLike
}

export function extractTenantContext(req: RequestLike): TenantRequestContext {
  const salonId = req.headers.get('x-salon-id')?.trim() || ''
  const userId = req.headers.get('x-user-id')?.trim() || ''
  const rawRole = req.headers.get('x-user-role')?.trim() || ''
  const profissionalId = req.headers.get('x-profissional-id')?.trim() || null

  if (!salonId || !userId || !rawRole) {
    throw new UnauthorizedError('Contexto de sessão ausente nos headers do middleware')
  }

  if (rawRole !== 'gestor' && rawRole !== 'profissional') {
    throw new ForbiddenError('Papel de sessão inválido')
  }

  if (rawRole === 'profissional' && !profissionalId) {
    throw new ForbiddenError('Sessão profissional sem profissionalId vinculado')
  }

  return {
    salonId,
    userId,
    role: rawRole,
    profissionalId,
  }
}

export function requireRole(
  ctx: TenantRequestContext,
  allowedRoles: readonly TenantRole[],
): TenantRequestContext {
  if (!allowedRoles.includes(ctx.role)) {
    throw new ForbiddenError('Operação não permitida para este papel')
  }
  return ctx
}
