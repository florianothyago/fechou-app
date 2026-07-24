import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getSalonId } from '@/lib/auth'
import { formatHoraAgendamento, parseLocalDateOnly } from '@/lib/agenda-time'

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

  return NextResponse.json({ agendamentos: itens })
}
