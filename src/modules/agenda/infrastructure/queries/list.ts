import { db } from '@/lib/db'
import { temSobreposicao } from '@/lib/calcDisponibilidade'
import { Prisma } from '@prisma/client'
import { formatDataAgendamento, formatHoraAgendamento, minutosDoDia, parseLocalDateTime, parseLocalDateOnly } from '@/lib/agenda-time'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { withSerializableRetry } from '@/lib/prisma-retry'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function list(ctx: TenantRequestContext | null, query: URLSearchParams) {
const searchParams = query
  const dataParam = searchParams.get('data')   // YYYY-MM-DD for a specific day
  const mesParam = searchParams.get('mes')     // YYYY-MM for month overview

  // --- Month overview: return array of date strings that have appointments ---
  if (mesParam) {
    const [yearStr, monthStr] = mesParam.split('-')
    const year = parseInt(yearStr, 10)
    const month = parseInt(monthStr, 10) - 1 // 0-indexed

    const startOfMonth = parseLocalDateOnly(`${year}-${String(month + 1).padStart(2, '0')}-01`)
    const endOfMonth = new Date(Date.UTC(year, month+1, 1))

    const agendamentosMes = await db.agendamento.findMany({
      where: {
        salonId: ctx?.salonId ?? '',
        dataHora: { gte: startOfMonth, lt: endOfMonth },
      },
      select: { dataHora: true },
    })

    const datasSet = new Set<string>()
    for (const a of agendamentosMes) {
      datasSet.add(formatDataAgendamento(new Date(a.dataHora)))
    }

    return asDTO({ datas: Array.from(datasSet) })
  }

  // --- Specific day or default to today ---
  const agora = new Date()
  const hoje = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()))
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

  const agendamentos = await db.agendamento.findMany({
    where: {
      salonId: ctx?.salonId ?? '',
      dataHora: { gte: diaInicio, lt: diaFim },
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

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
