import { formatDataAgendamento,parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { asDTO } from './result'

export async function month(ctx: TenantRequestContext | null, query: AgendaQuery, repo: IAgendaReadRepository) {
const salonId = ctx?.salonId ?? ''
  const searchParams = query
  const inicioStr = searchParams.inicio
  const fimStr = searchParams.fim
  if (!inicioStr || !fimStr) return asDTO({ erro: 'inicio e fim obrigatorios' }, { status: 400 })

  const inicio = parseLocalDateOnly(inicioStr)
  const fimInicio = parseLocalDateOnly(fimStr)
  const fim = new Date(fimInicio.getTime() + 24 * 60 * 60 * 1000)
  const mesConsultado = inicioStr.slice(5, 7)

  const agendamentos = await repo.dates({salonId,start:inicio,end:fim})

  const dias = new Set<number>()
  for (const a of agendamentos) {
    const data = formatDataAgendamento(new Date(a.dataHora))
    if (data.slice(5, 7) === mesConsultado) {
      dias.add(Number(data.slice(8, 10)))
    }
  }

  return asDTO({ dias: Array.from(dias).sort((a, b) => a - b) })

}
