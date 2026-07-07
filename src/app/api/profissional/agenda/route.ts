import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/profissional/agenda?data=YYYY-MM-DD
 * Retorna agendamentos do profissional em um dia
 */
export async function GET(request: Request) {
  const profissionalId = getProfissionalId(request)
  const salonId = getSalonId(request)

  if (!profissionalId) {
    return NextResponse.json({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const dataStr = searchParams.get('data')
  if (!dataStr) {
    // Sem data = hoje
    const hoje = new Date()
    var ano = hoje.getFullYear()
    var mes = hoje.getMonth() + 1
    var dia = hoje.getDate()
  } else {
    var [ano, mes, dia] = dataStr.split('-').map(Number)
  }

  const inicio = new Date(ano, mes - 1, dia, 0, 0, 0, 0)
  const fim = new Date(ano, mes - 1, dia, 23, 59, 59, 999)

  const agendamentos = await db.agendamento.findMany({
    where: { profissionalId, salonId, dataHora: { gte: inicio, lte: fim } },
    include: {
      cliente: true,
      servico: true,
      adicionais: { include: { adicional: true } },
    },
    orderBy: { dataHora: 'asc' },
  })

  const formatHora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

  const itens = agendamentos.map(a => ({
    id: a.id,
    horario: formatHora(new Date(a.dataHora)),
    data: new Date(a.dataHora).toLocaleDateString('pt-BR'),
    cliente: a.cliente.nome,
    clienteTelefone: a.cliente.telefone,
    servico: a.servico.nome,
    servicoId: a.servicoId,
    preco: a.servico.precoBase,
    adicionais: a.adicionais.map(ad => ({
      id: ad.adicional.id,
      nome: ad.adicional.nome,
      preco: ad.adicional.preco,
    })),
    status: a.status,
  }))

  return NextResponse.json({ agendamentos: itens })
}