import { db } from '@/lib/db'
import { formatHoraAgendamento, parseLocalDateOnly } from '@/lib/agenda-time'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function day(ctx: TenantRequestContext | null, query: URLSearchParams) {
const salonId = ctx?.salonId ?? ''
  const searchParams = query
  const dataStr = searchParams.get('data')
  if (!dataStr) return asDTO({ erro: 'data obrigatoria' }, { status: 400 })

  const inicio = parseLocalDateOnly(dataStr)
  const fim = new Date(inicio.getTime() + 24 * 60 * 60 * 1000)

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: inicio, lt: fim } },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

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
