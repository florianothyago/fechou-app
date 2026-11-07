import { db } from '@/lib/db'
import type { SessionPayload } from '@/lib/auth'

/** Consultas são feitas a cada acesso; falhas devem ser tratadas como indisponibilidade. */
export async function sessaoRevogada(session: SessionPayload): Promise<boolean> {
  if (typeof session.sessionVersion !== 'string') return true
  const user = await db.usuario.findUnique({
    where: { id: session.userId },
    select: { salonId: true, papel: true, profissionalId: true, sessoesValidasDesde: true,
      profissional: { select: { ativo: true, salonId: true } } },
  })
  return !user || user.salonId !== session.salonId || user.papel !== session.role ||
    (user.profissionalId ?? null) !== (session.profissionalId ?? null) ||
    String(user.sessoesValidasDesde?.getTime() ?? 0) !== session.sessionVersion ||
    (session.role === 'profissional' && (!user.profissional?.ativo || user.profissional.salonId !== session.salonId))
}
