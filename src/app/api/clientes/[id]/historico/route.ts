import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/clientes/[id]/historico
 * Retorna historico de agendamentos de um cliente com resumo financeiro
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const salonId = getSalonId(request)

  // Verifica se cliente existe e pertence ao salao
  const cliente = await db.cliente.findFirst({
    where: { id, salonId, ativo: true },
  })
  if (!cliente) {
    return NextResponse.json({ erro: 'Cliente nao encontrado' }, { status: 404 })
  }

  // Busca todos os agendamentos do cliente
  const agendamentos = await db.agendamento.findMany({
    where: { clienteId: id, salonId },
    include: {
      profissional: { select: { nome: true } },
      servico: { select: { nome: true, precoBase: true } },
      adicionais: { include: { adicional: { select: { nome: true, preco: true } } } },
      pagamentos: { take: 1 },
    },
    orderBy: { dataHora: 'desc' },
  })

  const formatHora = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const formatDate = (d: Date) =>
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })

  const itens = agendamentos.map((a) => ({
    id: a.id,
    data: formatDate(new Date(a.dataHora)),
    horario: formatHora(new Date(a.dataHora)),
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    adicionais: a.adicionais.map((ad) => ad.adicional.nome),
    status: a.status,
    valor: a.pagamentos[0]?.valorTotal ?? 0,
    formaPagamento: a.pagamentos[0]?.formaPagamento ?? '',
  }))

  // Calcula estatisticas
  const finalizados = agendamentos.filter((a) => a.status === 'finalizado')
  const totalGasto = finalizados.reduce(
    (sum, a) => sum + (a.pagamentos[0]?.valorTotal ?? 0),
    0
  )
  const cancelados = agendamentos.filter((a) => a.status === 'cancelado').length
  const naoCompareceu = agendamentos.filter((a) => a.status === 'nao_compareceu').length
  const ultimaVisita =
    finalizados.length > 0
      ? formatDate(new Date(finalizados[0].dataHora))
      : null

  return NextResponse.json({
    cliente: { id: cliente.id, nome: cliente.nome, telefone: cliente.telefone },
    estatisticas: {
      totalAtendimentos: finalizados.length,
      totalGasto: Math.round(totalGasto * 100) / 100,
      cancelados,
      naoCompareceu,
      ultimaVisita,
    },
    agendamentos: itens,
  })
}