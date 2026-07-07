import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const profissionalId = getProfissionalId(request)
  const salonId = getSalonId(request)

  if (!profissionalId) {
    return NextResponse.json({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const profissional = await db.profissional.findUnique({
    where: { id: profissionalId, salonId },
    select: {
      id: true,
      nome: true,
      tipoVinculo: true,
      geraFinanceiro: true,
      aluguelMensal: true,
      ativo: true,
    },
  })

  if (!profissional) {
    return NextResponse.json({ erro: 'Profissional nao encontrado' }, { status: 404 })
  }

  // Resumo de hoje
  const hoje = new Date()
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 0, 0, 0, 0)
  const fimHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59, 999)

  const [agendamentosHoje, totalAtendidos, saldoInfo] = await Promise.all([
    db.agendamento.count({
      where: { profissionalId, salonId, dataHora: { gte: inicioHoje, lte: fimHoje } },
    }),
    db.agendamento.count({
      where: { profissionalId, salonId, status: 'finalizado' },
    }),
    db.saldoProfissional.findUnique({
      where: { profissionalId },
      select: { saldoAPagar: true },
    }),
  ])

  const salao = await db.salon.findUnique({
    where: { id: salonId },
    select: { nome: true, slug: true, horaAbertura: true, horaFechamento: true },
  })

  // Servicos que este profissional ja executou
  const servicosExecutados = await db.agendamento.findMany({
    where: { profissionalId, salonId, status: 'finalizado' },
    distinct: ['servicoId'],
    select: { servico: { select: { id: true, nome: true, precoBase: true, duracaoMinutos: true } } },
  })

  return NextResponse.json({
    profissional,
    salao,
    resumo: {
      agendamentosHoje,
      totalAtendidos,
      saldoAPagar: saldoInfo?.saldoAPagar || 0,
      servicosVinculados: servicosExecutados.map(s => s.servico),
    },
  })
}