import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { gerarSlots,minutosParaHora,slotsDisponiveis } from '../../domain/DisponibilidadeEngine'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'

export async function availability(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const searchParams = query
  const slug = searchParams.slug
  const profissionalId = searchParams.profissionalId
  const dataStr = searchParams.data
  const duracaoStr = searchParams.duracaoServico

  if (!slug || !profissionalId || !dataStr || !duracaoStr) {
    return asDTO({ erro: 'slug, profissionalId, data e duracaoServico sao obrigatorios' }, { status: 400 })
  }

  const duracao = Number(duracaoStr)
  if (!Number.isInteger(duracao) || duracao <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }

  const salon = await repo.salonBySlug(slug)
  if (!salon) return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })

  const profissional = await repo.professional(salon.id, profissionalId)
  if (!profissional) return asDTO({ erro: 'Profissional nao encontrado' }, { status: 404 })

  const salonId = salon.id
  let dataInicio: Date
  try {
    dataInicio = parseLocalDateOnly(dataStr)
  } catch {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }
  const [year, month, day] = dataStr.split('-').map(Number)
  if (dataInicio.getUTCFullYear() !== year || dataInicio.getUTCMonth() !== month - 1 || dataInicio.getUTCDate() !== day) {
    return asDTO({ erro: 'data ou duracaoServico invalida' }, { status: 400 })
  }
  const dataFim = new Date(dataInicio.getTime() + 24 * 60 * 60 * 1000)

  const horaAbertura = salon.horaAbertura ?? 480
  const horaFechamento = salon.horaFechamento ?? 1200

  // Busca agendamentos do profissional na data (somente agendados)
  const agendamentos = await repo.appointments({salonId,start:dataInicio,end:dataFim,profissionalId,occupiedOnly:true})

  const slots=slotsDisponiveis(
    gerarSlots(minutosParaHora(horaAbertura),minutosParaHora(horaFechamento)),
    agendamentos.map(a=>({id:a.id,profissionalId:a.profissionalId,dataHora:a.dataHora,duracaoMinutos:duracaoTotalAgendamento(a)})),
    profissionalId,duracao,
  ).map(slot=>slot.hora)

  return asDTO({ slots })

}
