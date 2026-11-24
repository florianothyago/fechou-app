import { describe, expect, it, vi } from 'vitest'
import { IdentidadeUseCases } from '@/modules/identidade/application/use-cases/IdentidadeUseCases'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'

const BRUNA = { id: 'u-bruna', salonId: 's1', email: 'bruna@x.test', nome: 'Bruna', papel: 'profissional', profissionalId: 'p1', sessoesValidasDesde: null as Date | null }
const GESTORA = { ...BRUNA, id: 'u-gestora', email: 'g@x.test', nome: 'Rose', papel: 'gestor', profissionalId: null }

function montar(usuarios = [BRUNA, GESTORA]) {
  const repo = {
    activeIdentity: vi.fn(async (ctx: { userId: string; salonId: string; role: string }) => ({ userId: ctx.userId, salonId: ctx.salonId, profissionalId: null, papel: ctx.role, professionalSalonId: null, professionalActive: null })),
    teamUser: vi.fn(async (salonId: string, alvo: { usuarioId?: string; profissionalId?: string }) =>
      usuarios.find((u) => u.salonId === salonId && (u.id === alvo.usuarioId || (!!alvo.profissionalId && u.profissionalId === alvo.profissionalId))) ?? null),
    teamUsers: vi.fn(async () => usuarios.filter((u) => u.papel !== 'gestor')),
    inviteIssuerCutoff: vi.fn(async () => null),
    resetPassword: vi.fn(async (_s: string, id: string) => usuarios.find((u) => u.id === id)),
    salon: vi.fn(async () => ({ nome: 'Studio', whatsapp: null })),
  }
  const crypto = {
    hash: vi.fn(async (s: string) => `hash:${s}`),
    verify: vi.fn(async () => true),
    signSession: vi.fn(async () => 'sessao'),
    signInvite: vi.fn(async () => 'token'),
    verifyInvite: vi.fn(),
    expiredInvite: vi.fn(async () => null),
  }
  return { useCases: new IdentidadeUseCases(repo as never, crypto as never), repo, crypto }
}
const CTX = { salonId: 's1', userId: 'u-gestora', role: 'gestor', profissionalId: null } as never

describe('D-03: gestora redefine a senha da equipe', () => {
  it('só a gestora gera o link', async () => {
    const { useCases } = montar()
    const profissional = { salonId: 's1', userId: 'u-bruna', role: 'profissional', profissionalId: 'p1' } as never
    await expect(useCases.resetLink(profissional, { usuarioId: 'u-bruna' })).rejects.toBeInstanceOf(ForbiddenError)
  })

  it('o link leva o usuário alvo e não expõe a senha', async () => {
    const { useCases, crypto } = montar()
    const r = await useCases.resetLink(CTX, { profissionalId: 'p1' })
    expect(r.conviteUrl).toBe('/aceitar-convite?token=token')
    expect(crypto.signInvite).toHaveBeenCalledWith(expect.objectContaining({ redefinirUsuarioId: 'u-bruna', salonId: 's1', role: 'profissional' }))
  })

  it('recusa a própria gestora e pessoa fora do salão', async () => {
    const { useCases } = montar()
    await expect(useCases.resetLink(CTX, { usuarioId: 'u-gestora' })).rejects.toBeInstanceOf(NotFoundError)
    const outroSalao = { salonId: 's2', userId: 'u-gestora', role: 'gestor', profissionalId: null } as never
    await expect(useCases.resetLink(outroSalao, { usuarioId: 'u-bruna' })).rejects.toBeInstanceOf(NotFoundError)
  })

  it('troca a senha, marca o corte das sessões e entra', async () => {
    const { useCases, repo, crypto } = montar()
    crypto.verifyInvite.mockResolvedValue({ salonId: 's1', email: 'bruna@x.test', redefinirUsuarioId: 'u-bruna', sessionVersion: '0', iat: 1000 })
    const r = await useCases.acceptInvite({ token: 't', senha: 'NovaSenha123!' })
    expect(repo.resetPassword).toHaveBeenCalledWith('s1', 'u-bruna', 'bruna@x.test', 'hash:NovaSenha123!', expect.any(Date), null)
    expect(r.sessionToken).toBe('sessao')
    expect(r.body).toMatchObject({ redirect: '/profissional' })
  })

  it('link emitido antes da última troca não vale de novo', async () => {
    const usada = { ...BRUNA, sessoesValidasDesde: new Date(2_000_000) }
    const { useCases, repo, crypto } = montar([usada, GESTORA])
    crypto.verifyInvite.mockResolvedValue({ salonId: 's1', email: 'bruna@x.test', redefinirUsuarioId: 'u-bruna', iat: 1999 })
    await expect(useCases.acceptInvite({ token: 't', senha: 'NovaSenha123!' })).rejects.toBeInstanceOf(ValidationError)
    expect(repo.resetPassword).not.toHaveBeenCalled()
  })

  it('link adulterado para a gestora é recusado na prévia e na troca', async () => {
    const { useCases, repo, crypto } = montar()
    crypto.verifyInvite.mockResolvedValue({ salonId: 's1', email: 'g@x.test', redefinirUsuarioId: 'u-gestora', iat: 3000 })
    await expect(useCases.previewInvite('t')).rejects.toBeInstanceOf(ValidationError)
    await expect(useCases.acceptInvite({ token: 't', senha: 'NovaSenha123!' })).rejects.toBeInstanceOf(ValidationError)
    expect(repo.resetPassword).not.toHaveBeenCalled()
  })
})
