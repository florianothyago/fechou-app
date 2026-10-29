import { beforeEach, describe, expect, it, vi } from 'vitest'

const { usuarioFindUnique } = vi.hoisted(() => ({ usuarioFindUnique: vi.fn() }))

vi.mock('@/lib/db', () => ({ db: { usuario: { findUnique: usuarioFindUnique } } }))

import { identidade, assertActiveIdentity } from '@/modules/identidade'
import { ForbiddenError } from '@/shared/errors/domain-errors'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { TenantRequestContext } from '@/shared/http/tenant-context'

const manager: TenantRequestContext = { userId: 'user-a', salonId: 'salon-a', role: 'gestor', profissionalId: null }
const professional: TenantRequestContext = { userId: 'user-p', salonId: 'salon-a', role: 'profissional', profissionalId: 'pro-a' }
const managerSnapshot: ActiveIdentitySnapshot = {
 userId: 'user-a', salonId: 'salon-a', papel: 'gestor', profissionalId: null, professionalSalonId: null, professionalActive: null,
}
const professionalSnapshot: ActiveIdentitySnapshot = {
 userId: 'user-p', salonId: 'salon-a', papel: 'profissional', profissionalId: 'pro-a', professionalSalonId: 'salon-a', professionalActive: true,
}

describe('active identity policy and facade', () => {
 beforeEach(() => vi.clearAllMocks())

 it('allows a current manager and professional snapshot', () => {
  expect(() => assertActiveIdentity(manager, managerSnapshot)).not.toThrow()
  expect(() => assertActiveIdentity(professional, professionalSnapshot)).not.toThrow()
 })

 it.each([
  ['missing user', manager, null],
  ['foreign tenant', manager, { ...managerSnapshot, salonId: 'salon-b' }],
  ['foreign user', manager, { ...managerSnapshot, userId: 'user-b' }],
  ['role changed to professional', manager, { ...managerSnapshot, profissionalId: 'pro-a' }],
  ['professional id changed', professional, { ...professionalSnapshot, profissionalId: 'pro-b' }],
  ['professional missing', professional, { ...professionalSnapshot, professionalSalonId: null, professionalActive: null }],
  ['professional inactive', professional, { ...professionalSnapshot, professionalActive: false }],
  ['professional belongs to another tenant', professional, { ...professionalSnapshot, professionalSalonId: 'salon-b' }],
 ])('denies %s in the pure policy', (_label, ctx, snapshot) => {
  expect(() => assertActiveIdentity(ctx, snapshot as ActiveIdentitySnapshot | null)).toThrow(ForbiddenError)
 })

 it('resolves the current identity with a user and tenant scoped query before authorizing', async () => {
  usuarioFindUnique.mockResolvedValue({
   id: 'user-p', salonId: 'salon-a', papel: 'profissional', profissionalId: 'pro-a', profissional: { salonId: 'salon-a', ativo: true },
  })

  await expect(identidade.authorizeActiveSession(professional)).resolves.toBeUndefined()
  expect(usuarioFindUnique).toHaveBeenCalledWith({
   where: { id: 'user-p', salonId: 'salon-a' },
   select: { id: true, salonId: true, profissionalId: true, papel: true, profissional: { select: { salonId: true, ativo: true } } },
  })
 })

 it('denies a removed user and a newly inactive professional through the facade', async () => {
  usuarioFindUnique.mockResolvedValue(null)
  await expect(identidade.authorizeActiveSession(manager)).rejects.toBeInstanceOf(ForbiddenError)

  usuarioFindUnique.mockResolvedValue({
   id: 'user-p', salonId: 'salon-a', papel: 'profissional', profissionalId: 'pro-a', profissional: { salonId: 'salon-a', ativo: false },
  })
  await expect(identidade.authorizeActiveSession(professional)).rejects.toBeInstanceOf(ForbiddenError)
 })
})
