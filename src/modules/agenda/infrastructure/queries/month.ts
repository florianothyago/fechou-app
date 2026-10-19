import { db } from '@/lib/db'
import { formatDataAgendamento, parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function month(ctx: TenantRequestContext | null, query: URLSearchParams) {
const salonId = ctx?.salonId ?? ''
  const searchParams = query
  const inicioStr = searchParams.get('inicio')
  const fimStr = searchParams.get('fim')
  if (!inicioStr || !fimStr) return asDTO({ erro: 'inicio e fim obrigatorios' }, { status: 400 })

  const inicio = parseLocalDateOnly(inicioStr)
  const fimInicio = parseLocalDateOnly(fimStr)
  const fim = new Date(fimInicio.getTime() + 24 * 60 * 60 * 1000)
  const mesConsultado = inicioStr.slice(5, 7)

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: inicio, lt: fim } },
    select: { dataHora: true },
  })

  const dias = new Set<number>()
  for (const a of agendamentos) {
    const data = formatDataAgendamento(new Date(a.dataHora))
    if (data.slice(5, 7) === mesConsultado) {
      dias.add(Number(data.slice(8, 10)))
    }
  }

  return asDTO({ dias: Array.from(dias).sort((a, b) => a - b) })

}
