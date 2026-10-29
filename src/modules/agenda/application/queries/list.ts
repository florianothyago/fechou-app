import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { formatDataAgendamento,formatHoraAgendamento,parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { instantToCivilDate, toInstant, toIanaTimeZone } from '@/shared/civil-time'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'

export async function list(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const searchParams = query
  const dataParam = searchParams.data   // YYYY-MM-DD for a specific day
  const mesParam = searchParams.mes     // YYYY-MM for month overview

  // --- Month overview: return array of date strings that have appointments ---
  if (mesParam) {
    const [yearStr, monthStr] = mesParam.split('-')
    const year = parseInt(yearStr, 10)
    const month = parseInt(monthStr, 10) - 1 // 0-indexed

    const startOfMonth = parseLocalDateOnly(`${year}-${String(month + 1).padStart(2, '0')}-01`)
    const endOfMonth = new Date(Date.UTC(year, month+1, 1))

    const agendamentosMes = await repo.dates({salonId:ctx?.salonId ?? '',start:startOfMonth,end:endOfMonth})

    const datasSet = new Set<string>()
    for (const a of agendamentosMes) {
      datasSet.add(formatDataAgendamento(new Date(a.dataHora)))
    }

    return asDTO({ datas: Array.from(datasSet) })
  }

  // --- Specific day or default to today ---
  const agora = new Date()
  const salon = dataParam ? null : await repo.salonById(ctx?.salonId ?? '')
  if (!dataParam && !salon) return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })
  const hojeCivil = salon?.timeZone ? instantToCivilDate(toInstant(agora), toIanaTimeZone(salon.timeZone)) : agora.toISOString().slice(0, 10)
  const hoje = parseLocalDateOnly(hojeCivil)
  const amanha = new Date(hoje)
  amanha.setUTCDate(amanha.getUTCDate() + 1)

  let diaInicio = hoje
  let diaFim = amanha
  let diaExtenso: Date = hoje

  if (dataParam) {
    const [y, m, d] = dataParam.split('-').map(Number)
    diaExtenso = parseLocalDateOnly(dataParam)
    diaInicio = parseLocalDateOnly(dataParam)
    diaFim = new Date(diaInicio.getTime() + 24 * 60 * 60 * 1000)
  }

  const agendamentos = await repo.appointments({salonId:ctx?.salonId ?? '',start:diaInicio,end:diaFim})

  const dataExtenso = diaExtenso.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

  const itens = agendamentos.map((a) => ({
    id: a.id,
    horario: formatHoraAgendamento(new Date(a.dataHora)),
    cliente: a.cliente.nome,
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    adicionais: a.adicionais.map((ad) => ad.adicional.nome),
    status: a.status,
    observacoes: a.observacoes,
    duracaoMinutos: duracaoTotalAgendamento(a),
    preco: a.servico.precoBase,
  }))

  return asDTO({
    salon: '',
    data: dataExtenso,
    agendamentos: itens,
  })

}
