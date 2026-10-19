import { db } from '@/lib/db'
import { formatHoraAgendamento, parseLocalDateOnly } from '@/lib/agenda-time'
import { normalizarAgendamentoStatus } from '@/lib/agendamento-status'
import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { asDTO } from './result'
import { DomainError } from '@/shared/errors/domain-errors'

export async function professionalAgenda(ctx: TenantRequestContext | null, query: URLSearchParams) {
const profissionalId = ctx?.profissionalId ?? null
  const salonId = ctx?.salonId ?? ''

  if (!profissionalId) {
    return asDTO({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, salonId, ativo: true },
    select: { id: true },
  })
  if (!profissional) {
    return asDTO({ erro: 'Profissional inativa ou nao encontrada' }, { status: 404 })
  }

  const salao = await db.salon.findUnique({ where: { id: salonId }, select: { id: true } })
  if (!salao) {
    return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })
  }

  const searchParams = query
  const dataStr = searchParams.get('data')
  const inicioStr = searchParams.get('inicio')
  const fimStr = searchParams.get('fim')
  const datePattern = /^\d{4}-\d{2}-\d{2}$/
  const isValidCivilDate = (value: string) => {
    if (!datePattern.test(value)) return false
    const parsed = parseLocalDateOnly(value)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }

  if ((inicioStr && !fimStr) || (!inicioStr && fimStr) || (dataStr && (inicioStr || fimStr))) {
    return asDTO({ erro: 'Informe data ou o intervalo inicio e fim' }, { status: 400 })
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const inicioCivil = inicioStr ?? dataStr ?? hoje
  const fimCivil = fimStr ?? dataStr ?? hoje
  if (!isValidCivilDate(inicioCivil) || !isValidCivilDate(fimCivil)) {
    return asDTO({ erro: 'Data invalida; use YYYY-MM-DD' }, { status: 400 })
  }

  const inicio = parseLocalDateOnly(inicioCivil)
  const fimInicio = parseLocalDateOnly(fimCivil)
  const dias = Math.round((fimInicio.getTime() - inicio.getTime()) / 86_400_000) + 1
  if (dias < 1) {
    return asDTO({ erro: 'fim deve ser igual ou posterior a inicio' }, { status: 400 })
  }
  if (dias > 366) {
    return asDTO({ erro: 'Intervalo maximo de 366 dias' }, { status: 400 })
  }
  const fim = new Date(fimInicio.getTime() + 86_400_000)

  const agendamentos = await db.agendamento.findMany({
    where: { profissionalId, salonId, dataHora: { gte: inicio, lt: fim } },
    include: {
      cliente: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  const itens = agendamentos.map(a => ({
    id: a.id,
    horario: formatHoraAgendamento(new Date(a.dataHora)),
    data: new Date(a.dataHora).toLocaleDateString('pt-BR', { timeZone: 'UTC' }),
    cliente: a.cliente.nome,
    clienteTelefone: a.cliente.telefone,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    preco: a.servico.precoBase + a.adicionais.reduce((total, ad) => total + ad.adicional.preco, 0),
    adicionais: a.adicionais.map(ad => ({
      id: ad.adicional.id,
      nome: ad.adicional.nome,
      preco: ad.adicional.preco,
    })),
    status: normalizarAgendamentoStatus(a.status),
    observacoes: a.observacoes,
    duracaoMinutos: duracaoTotalAgendamento(a),
  }))

  return asDTO({ agendamentos: itens, periodo: { inicio: inicioCivil, fim: fimCivil } })

}
