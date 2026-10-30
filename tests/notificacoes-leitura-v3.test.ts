import { describe, expect, it, vi } from 'vitest'
const { db, authorize } = vi.hoisted(() => ({ db: { notificacaoEquipe: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn() } }, authorize: vi.fn() }))
vi.mock('@/shared/db/client', () => ({ db }))
vi.mock('@/modules/identidade', () => ({ identidade: { authorizeActiveSession: authorize }, assertActiveIdentity: vi.fn() }))
import { listarNotificacoes } from '@/modules/comunicacao/infrastructure/PrismaNotificacoes'
import { isAllowed } from '@/lib/authz'

const ctx = { salonId: 's1', userId: 'u1', role: 'profissional' as const, profissionalId: 'p1' }
describe('notificações privadas', () => {
 it('autoriza a sessão e consulta apenas os avisos do usuário do salão', async () => {
  db.notificacaoEquipe.findMany.mockResolvedValue([{ id: 'n1', tipo: 'reserva.nova', recursoId: 'a1', criadoEm: new Date('2026-10-29T12:00:00Z'), lidaEm: null }])
  db.notificacaoEquipe.count.mockResolvedValue(1)
  const result = await listarNotificacoes(ctx, null)
  expect(authorize).toHaveBeenCalledWith(ctx)
  expect(db.notificacaoEquipe.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { salonId: 's1', destinatarioUsuarioId: 'u1' } }))
  expect(db.notificacaoEquipe.count).toHaveBeenCalledWith({ where: { salonId: 's1', destinatarioUsuarioId: 'u1', lidaEm: null } })
  expect(result).toMatchObject({ naoLidas: 1, nextCursor: null, itens: [{ id: 'n1', tipo: 'reserva.nova' }] })
  for (const role of ['profissional', 'gestor', 'recepcionista'] as const) expect(isAllowed('/api/notificacoes', 'GET', role)).toBe(true)
 })
 it('não usa cursor pertencente a outra pessoa', async () => {
  db.notificacaoEquipe.findFirst.mockResolvedValue(null)
  await expect(listarNotificacoes(ctx, 'outra')).rejects.toThrow('Cursor inválido')
  expect(db.notificacaoEquipe.findFirst).toHaveBeenCalledWith({ where: { id: 'outra', salonId: 's1', destinatarioUsuarioId: 'u1' }, select: { id: true } })
 })
})
