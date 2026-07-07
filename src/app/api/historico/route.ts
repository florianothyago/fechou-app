import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const { searchParams } = new URL(request.url)
  const dataParam = searchParams.get('data') // formato: YYYY-MM-DD (dia específico)
  const periodo = searchParams.get('periodo') // 'semana' | 'mes' | 'ano'

  let inicio: Date
  let fim: Date

  if (dataParam) {
    inicio = new Date(dataParam + 'T00:00:00')
    fim = new Date(dataParam + 'T23:59:59')
  } else if (periodo) {
    fim = new Date()
    fim.setHours(23, 59, 59, 999)
    inicio = new Date(fim)
    if (periodo === 'semana') {
      inicio.setDate(inicio.getDate() - 6)
    } else if (periodo === 'mes') {
      inicio.setMonth(inicio.getMonth() - 1)
      inicio.setDate(inicio.getDate() + 1) // dia seguinte ao de um mês atrás
    } else if (periodo === 'ano') {
      inicio.setFullYear(inicio.getFullYear() - 1)
      inicio.setDate(inicio.getDate() + 1)
    }
    inicio.setHours(0, 0, 0, 0)
  } else {
    // Sem parâmetro = últimos 7 dias
    fim = new Date()
    fim.setHours(23, 59, 59, 999)
    inicio = new Date(fim)
    inicio.setDate(inicio.getDate() - 6)
    inicio.setHours(0, 0, 0, 0)
  }

  const agendamentos = await db.agendamento.findMany({
    where: {
      salonId,
      status: 'finalizado',
      dataHora: { gte: inicio, lt: fim },
      profissional: {
        OR: [
          { tipoVinculo: { not: 'sublocada' } },
          { aluguelMensal: 0 },
        ],
      },
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
      pagamentos: { take: 1 },
    },
    orderBy: { dataHora: 'desc' },
  })

  const formatHora = (d: Date) =>
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const formatDate = (d: Date) =>
    d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

  const itens = agendamentos.map((a) => {
    const pg = a.pagamentos[0]
    const adicionaisNomes = a.adicionais.map((ad) => ad.adicional.nome)
    const servicoCompleto = a.servico.nome +
      (adicionaisNomes.length > 0 ? ` + ${adicionaisNomes.join(', ')}` : '')

    return {
      id: a.id,
      data: formatDate(new Date(a.dataHora)),
      horario: formatHora(new Date(a.dataHora)),
      cliente: a.cliente.nome,
      profissional: a.profissional.nome,
      servico: servicoCompleto,
      valor: pg?.valorTotal ?? 0,
      formaPagamento: pg?.formaPagamento ?? '',
      formaLabel: {
        dinheiro: 'Dinheiro',
        pix: 'PIX',
        debito: 'Debito',
        credito_vista: 'Credito',
        credito_parcelado: 'Parcelado',
      }[pg?.formaPagamento ?? ''] ?? pg?.formaPagamento ?? '',
    }
  })

  // Agrupamento diario para resumo rapido
  const porDia: Record<string, number> = {}
  for (const a of agendamentos) {
    const dia = formatDate(new Date(a.dataHora))
    const pg = a.pagamentos[0]
    porDia[dia] = (porDia[dia] || 0) + (pg?.valorTotal ?? 0)
  }
  const resumoDiario = Object.entries(porDia).map(([dia, total]) => ({
    dia,
    total: Math.round(total * 100) / 100,
  }))

  return NextResponse.json({
    itens,
    resumoDiario,
    total: Math.round(agendamentos.reduce((acc, a) => acc + (a.pagamentos[0]?.valorTotal ?? 0), 0) * 100) / 100,
    quantidade: itens.length,
  })
}