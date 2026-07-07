import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/agenda/dia?data=YYYY-MM-DD
 * Retorna agendamentos de um dia específico
 */
export async function GET(request: Request) {
  const salonId = getSalonId(request)
  const { searchParams } = new URL(request.url)
  const dataStr = searchParams.get('data')
  if (!dataStr) return NextResponse.json({ erro: 'data obrigatoria' }, { status: 400 })

  const [ano, mes, dia] = dataStr.split('-').map(Number)
  const inicio = new Date(ano, mes - 1, dia, 0, 0, 0, 0)
  const fim = new Date(ano, mes - 1, dia, 23, 59, 59, 999)

  const agendamentos = await db.agendamento.findMany({
    where: { salonId, dataHora: { gte: inicio, lte: fim } },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  const formatHora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  const itens = agendamentos.map(a => ({
    id: a.id,
    horario: formatHora(new Date(a.dataHora)),
    cliente: a.cliente.nome,
    profissional: a.profissional.nome,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    adicionais: a.adicionais.map(ad => ad.adicional.nome),
    adicionaisDetalhe: a.adicionais.map(ad => ({ id: ad.adicional.id, nome: ad.adicional.nome, preco: ad.adicional.preco })),
    status: a.status,
    preco: a.servico.precoBase,
  }))

  return NextResponse.json({ agendamentos: itens })
}