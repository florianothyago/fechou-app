import { describe, expect, it, vi } from 'vitest'
const { db, tx, identity } = vi.hoisted(() => {
 const tx = { usuario: { findUnique: vi.fn() }, idempotentOperation: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() }, domainEventOutbox: { create: vi.fn() }, notificacaoEquipe: { findMany: vi.fn(), updateMany: vi.fn(), count: vi.fn() } }
 return { tx, db: { $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(tx)) }, identity: vi.fn() }
})
vi.mock('@/shared/db/client', () => ({ db }))
vi.mock('@/modules/identidade', () => ({ identidade: {}, assertActiveIdentity: identity }))
import { marcarNotificacoes } from '@/modules/comunicacao/infrastructure/PrismaNotificacoes'

it('marca apenas avisos do usuário e gera evento para cada alteração', async () => {
 tx.usuario.findUnique.mockResolvedValue({ id: 'u1', salonId: 's1', papel: 'gestor', profissionalId: null, profissional: null })
 tx.idempotentOperation.findUnique.mockResolvedValue(null)
 tx.notificacaoEquipe.findMany.mockResolvedValue([{ id: 'n1' }])
 tx.notificacaoEquipe.updateMany.mockResolvedValue({ count: 1 })
 tx.notificacaoEquipe.count.mockResolvedValue(2)
 const ctx = { salonId: 's1', userId: 'u1', role: 'gestor' as const, profissionalId: null }
 await expect(marcarNotificacoes(ctx, ['n1', 'outro'], 'key')).resolves.toEqual({ naoLidas: 2 })
 expect(identity).toHaveBeenCalled()
 expect(tx.notificacaoEquipe.findMany).toHaveBeenCalledWith({ where: { salonId: 's1', destinatarioUsuarioId: 'u1', id: { in: ['n1', 'outro'] }, lidaEm: null }, select: { id: true } })
 expect(tx.notificacaoEquipe.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ salonId: 's1', destinatarioUsuarioId: 'u1', id: { in: ['n1'] } }) }))
 expect(tx.domainEventOutbox.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ eventType: 'notificacao.lida', payload: expect.objectContaining({ destinatarioUsuarioId: 'u1' }) }) }))
})
