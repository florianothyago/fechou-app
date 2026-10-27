import { formatHoraAgendamento,parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'

export async function day(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const salonId = ctx?.salonId ?? ''
  const searchParams = query
  const dataStr = searchParams.data
  if (!dataStr) return asDTO({ erro: 'data obrigatoria' }, { status: 400 })

  const inicio = parseLocalDateOnly(dataStr)
  const fim = new Date(inicio.getTime() + 24 * 60 * 60 * 1000)

  const agendamentos = await repo.appointments({salonId,start:inicio,end:fim})

  const itens = agendamentos.map(a => ({
    id: a.id,
    horario: formatHoraAgendamento(new Date(a.dataHora)),
    cliente: a.cliente.nome,
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    adicionais: a.adicionais.map(ad => ad.adicional.nome),
    adicionaisDetalhe: a.adicionais.map(ad => ({ id: ad.adicional.id, nome: ad.adicional.nome, preco: ad.adicional.preco })),
    status: a.status,
    preco: a.servico.precoBase,
  }))

  return asDTO({ agendamentos: itens })

}
