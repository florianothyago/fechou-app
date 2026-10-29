import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import { db } from '@/shared/db/client'
import { identidade, assertActiveIdentity } from '@/modules/identidade'
import { ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { ReceiptCodec, DomainEventDraft } from '@/shared/application/ports/IDurableOperation'
import { apresentarNotificacao } from '../application/use-cases/NotificarEquipeUseCase'

const codec: ReceiptCodec<{ naoLidas: number }> = {
  encode: value => ({ naoLidas: value.naoLidas }),
  decode: value => {
    if (!value || typeof value !== 'object' || Array.isArray(value) || !('naoLidas' in value) || typeof value.naoLidas !== 'number' || !Number.isInteger(value.naoLidas) || value.naoLidas < 0) throw new Error('Recibo inválido')
    return { naoLidas: value.naoLidas }
  },
}
export async function listarNotificacoes(ctx: TenantRequestContext, cursor: string | null) {
  await identidade.authorizeActiveSession(ctx)
  if (cursor && !await db.notificacaoEquipe.findFirst({ where: { id: cursor, salonId: ctx.salonId, destinatarioUsuarioId: ctx.userId }, select: { id: true } })) throw new ValidationError('Cursor inválido')
  const where = { salonId: ctx.salonId, destinatarioUsuarioId: ctx.userId }
  const [rows, naoLidas] = await Promise.all([
    db.notificacaoEquipe.findMany({ where, orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }], take: 51, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) }),
    db.notificacaoEquipe.count({ where: { ...where, lidaEm: null } }),
  ])
  return { itens: rows.slice(0, 50).map(apresentarNotificacao), naoLidas, nextCursor: rows.length > 50 ? rows[49].id : null }
}
export async function marcarNotificacoes(ctx: TenantRequestContext, ids: unknown, operationId: string) {
  if (!Array.isArray(ids) || ids.length > 100 || ids.some(id => typeof id !== 'string' || !id || id.length > 200)) throw new ValidationError('Lista de notificações inválida')
  const values = [...new Set(ids as string[])].sort()
  const runner = new PrismaOperationRunner(db, tx => tx)
  return runner.execute({ salonId: ctx.salonId, actorId: `user:${ctx.userId}`, operationScope: 'notificacoes:lidas', operationId, input: { ids: values } }, codec, {
    authorize: async tx => {
      const user = await tx.usuario.findUnique({ where: { id: ctx.userId, salonId: ctx.salonId }, select: { id: true, salonId: true, papel: true, profissionalId: true, profissional: { select: { salonId: true, ativo: true } } } })
      assertActiveIdentity(ctx, user ? { userId: user.id, salonId: user.salonId, papel: user.papel, profissionalId: user.profissionalId, professionalSalonId: user.profissional?.salonId ?? null, professionalActive: user.profissional?.ativo ?? null } : null)
    },
    mutate: async tx => {
      const now = new Date(), where = { salonId: ctx.salonId, destinatarioUsuarioId: ctx.userId }
      const rows = await tx.notificacaoEquipe.findMany({ where: { ...where, id: { in: values }, lidaEm: null }, select: { id: true } })
      await tx.notificacaoEquipe.updateMany({ where: { ...where, id: { in: rows.map(r => r.id) }, lidaEm: null }, data: { lidaEm: now } })
      const naoLidas = await tx.notificacaoEquipe.count({ where: { ...where, lidaEm: null } })
      const events: DomainEventDraft[] = rows.map(row => ({ eventType: 'notificacao.lida', schemaVersion: 1, salonId: ctx.salonId, aggregateType: 'NotificacaoEquipe', aggregateId: row.id, occurredAt: now, payload: { salonId: ctx.salonId, notificacaoId: row.id, destinatarioUsuarioId: ctx.userId } }))
      return { result: { naoLidas }, events }
    },
  })
}
