import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { AgendaActor } from '../ports/IAgendaRepository'
import type { IAgendaReadRepository, PublicBookingSummary } from '../ports/IAgendaReadRepository'

export function formatCivilDateTime(date: Date): string {
  return date.toISOString().slice(0, 19)
}

export async function publicBookingSummary(
  actor: AgendaActor,
  bookingId: string,
  repo: IAgendaReadRepository,
): Promise<PublicBookingSummary> {
  const id = typeof bookingId === 'string' ? bookingId.trim() : ''
  if (!id) throw new NotFoundError('Agendamento nao encontrado')
  if (actor.role !== 'public' || !actor.salonId || !actor.actorId || actor.bookingId !== id) {
    throw new ForbiddenError('Autorização pública revogada ou pertence a outro ator')
  }

  const record = await repo.publicBookingById(actor.salonId, id)
  if (!record || record.salonId !== actor.salonId) {
    throw new NotFoundError('Agendamento nao encontrado')
  }
  if (!record.publicActorId || record.publicActorId !== actor.actorId) {
    throw new ForbiddenError('Autorização pública revogada ou pertence a outro ator')
  }
  if (
    record.profissional.salonId !== actor.salonId ||
    record.servico.salonId !== actor.salonId ||
    record.adicionais.some(item => item.adicional.salonId !== actor.salonId)
  ) {
    throw new ForbiddenError('Relacionamento fora do salão')
  }

  const duracaoMinutos = duracaoTotalAgendamento({
    duracaoMinutos: record.duracaoMinutos,
    servico: { duracaoMinutos: record.servico.duracaoMinutos },
    adicionais: record.adicionais,
  })

  return {
    id: record.id,
    status: record.status,
    dataHoraCivil: formatCivilDateTime(new Date(record.dataHora)),
    duracaoMinutos,
    profissional: {
      id: record.profissional.id,
      nome: record.profissional.nome,
    },
    servico: {
      id: record.servico.id,
      nome: record.servico.nome,
    },
  }
}
