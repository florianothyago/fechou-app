import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PrismaIdentidadeRepository } from '../PrismaIdentidadeRepository'

const mocks = vi.hoisted(() => ({ salon: vi.fn(), professional: vi.fn(), service: vi.fn(), rule: vi.fn() }))
vi.mock('@/lib/db', () => ({ db: {
  salon: { findUnique: mocks.salon }, profissional: { count: mocks.professional },
  servico: { count: mocks.service }, reguaComissao: { count: mocks.rule },
} }))
const ctx = { salonId: 's1', userId: 'u1', role: 'gestor' as const, profissionalId: null }

describe('prontidão de fuso do salão', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.professional.mockResolvedValue(1)
    mocks.service.mockResolvedValue(1)
    mocks.rule.mockResolvedValue(1)
  })
  it.each([null, 'fuso-invalido'])('mantém pendência para fuso %s', async (timeZone) => {
    mocks.salon.mockResolvedValue({ timeZone })
    const result = await new PrismaIdentidadeRepository().onboarding(ctx)
    expect(result).toEqual({ completo: false, profissionais: 1, servicos: 1, reguas: 1, pendencias: [{ code: 'TIME_ZONE', action: 'configuration' }] })
    expect(mocks.salon).toHaveBeenCalledWith({ where: { id: 's1' }, select: { timeZone: true } })
  })
  it('aceita fuso confirmado e preserva as demais contagens', async () => {
    mocks.salon.mockResolvedValue({ timeZone: 'America/Manaus' })
    expect(await new PrismaIdentidadeRepository().onboarding(ctx)).toEqual({ completo: true, profissionais: 1, servicos: 1, reguas: 1, pendencias: [] })
  })
  it('não marca completo quando falta requisito anterior', async () => {
    mocks.salon.mockResolvedValue({ timeZone: 'America/Manaus' })
    mocks.service.mockResolvedValue(0)
    expect((await new PrismaIdentidadeRepository().onboarding(ctx)).completo).toBe(false)
  })
})
