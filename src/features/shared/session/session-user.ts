import type { CommandScope } from '../commands/command-intent'

export interface SessionUser {
  id: string
  userId: string
  salonId: string
  role: 'gestor' | 'profissional'
  profissionalId: string | null
  nome: string
  email: string
  salonNome: string
  slug: string
}

export function decodeSessionUser(input: unknown): SessionUser {
  if (!input || typeof input !== 'object') throw new Error('Invalid session')
  const value = input as Record<string, unknown>
  const strings = ['id', 'salonId', 'nome', 'email'] as const
  if (strings.some(key => typeof value[key] !== 'string' || !String(value[key]).trim())) throw new Error('Invalid session identity')
  if (value.papel !== 'gestor' && value.papel !== 'profissional') throw new Error('Invalid role')
  if (value.papel === 'gestor' ? value.profissionalId !== null : typeof value.profissionalId !== 'string' || !value.profissionalId.trim()) throw new Error('Invalid professional identity')
  if (!value.salao || typeof value.salao !== 'object') throw new Error('Invalid salon')
  const salon = value.salao as Record<string, unknown>
  if (typeof salon.nome !== 'string' || typeof salon.slug !== 'string') throw new Error('Invalid salon')
  return {
    id: value.id as string, userId: value.id as string, salonId: value.salonId as string,
    role: value.papel, profissionalId: value.profissionalId as string | null,
    nome: value.nome as string, email: value.email as string, salonNome: salon.nome, slug: salon.slug,
  }
}

export function sessionScope(user: SessionUser): CommandScope {
  return { salonId: user.salonId, userId: user.id }
}
