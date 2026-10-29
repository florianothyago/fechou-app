import { beforeEach, describe, expect, it, vi } from 'vitest'

const { usuarioFindUnique, salonFindUnique } = vi.hoisted(() => ({
  usuarioFindUnique: vi.fn(),
  salonFindUnique: vi.fn(),
}))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: { findUnique: usuarioFindUnique },
    salon: { findUnique: salonFindUnique },
  },
}))

import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import { PrismaIdentidadeRepository } from '@/modules/identidade/infrastructure/PrismaIdentidadeRepository'
import type { TenantRequestContext } from '@/shared/http/tenant-context'

const repository = new PrismaIdentidadeRepository()
const managerContext: TenantRequestContext = {
  userId: 'user-a', salonId: 'salon-a', role: 'gestor', profissionalId: null,
}

function managerUser() {
  return {
    id: 'user-a', salonId: 'salon-a', nome: 'Maria', email: 'maria@example.test',
    senha: 'must-not-leak', papel: 'gestor', profissionalId: null, profissional: null,
  }
}

function professionalUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-p', salonId: 'salon-a', nome: 'Joana', email: 'joana@example.test',
    senha: 'must-not-leak', papel: 'profissional', profissionalId: 'professional-a',
    profissional: {
      id: 'professional-a', salonId: 'salon-a', nome: 'Joana', ativo: true,
      tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0,
    },
    ...overrides,
  }
}

describe('authenticated identity session scope', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    salonFindUnique.mockResolvedValue({ nome: 'Salao A', slug: 'salao-a' })
  })

  it('returns the additive salonId for a manager while preserving safe fields', async () => {
    usuarioFindUnique.mockResolvedValue(managerUser())

    const result = await repository.me(managerContext)

    expect(usuarioFindUnique).toHaveBeenCalledWith({
      where: { id: 'user-a', salonId: 'salon-a' }, include: { profissional: true },
    })
    expect(result).toMatchObject({
      id: 'user-a', salonId: 'salon-a', nome: 'Maria', email: 'maria@example.test',
      papel: 'gestor', profissionalId: null, profissional: null,
      salao: { nome: 'Salao A', slug: 'salao-a' },
    })
    expect(result).not.toHaveProperty('senha')
  })

  it('returns an active professional linked to the same tenant and session', async () => {
    usuarioFindUnique.mockResolvedValue(professionalUser())
    const context: TenantRequestContext = {
      userId: 'user-p', salonId: 'salon-a', role: 'profissional', profissionalId: 'professional-a',
    }

    const result = await repository.me(context)

    expect(result.papel).toBe('profissional')
    expect(result.id).toBe('user-p')
    expect(result.salonId).toBe('salon-a')
    expect(result.profissional).toMatchObject({ id: 'professional-a', salonId: 'salon-a', ativo: true })
    expect(result).not.toHaveProperty('senha')
  })

  it('denies a session whose role or professional ID differs from the database user', async () => {
    usuarioFindUnique.mockResolvedValue(professionalUser())

    await expect(repository.me(managerContext)).rejects.toBeInstanceOf(ForbiddenError)
    await expect(repository.me({
      userId: 'user-p', salonId: 'salon-a', role: 'profissional', profissionalId: 'professional-b',
    })).rejects.toBeInstanceOf(ForbiddenError)
  })

  it.each([
    ['inactive', { ativo: false, salonId: 'salon-a' }],
    ['linked to another tenant', { ativo: true, salonId: 'salon-b' }],
    ['missing', null],
  ])('denies a professional relation that is %s', async (_case, relation) => {
    usuarioFindUnique.mockResolvedValue(professionalUser({ profissional: relation }))
    const context: TenantRequestContext = {
      userId: 'user-p', salonId: 'salon-a', role: 'profissional', profissionalId: 'professional-a',
    }

    await expect(repository.me(context)).rejects.toBeInstanceOf(ForbiddenError)
  })

  it('does not resolve a user outside the authenticated tenant', async () => {
    usuarioFindUnique.mockResolvedValue(null)

    await expect(repository.me(managerContext)).rejects.toBeInstanceOf(NotFoundError)
  })
})
