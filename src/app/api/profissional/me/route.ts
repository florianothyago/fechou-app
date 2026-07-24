import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'
import { parseLocalDateOnly } from '@/lib/agenda-time'
import { AGENDAMENTO_STATUS, STATUS_NAO_COMPARECEU_COMPATIVEIS } from '@/lib/agendamento-status'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const profissionalId = getProfissionalId(request)
  const salonId = getSalonId(request)

  if (!profissionalId) {
    return NextResponse.json({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, salonId, ativo: true },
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
    return NextResponse.json({ erro: 'Profissional inativa ou nao encontrada' }, { status: 404 })
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const inicioHoje = parseLocalDateOnly(hoje)
  const fimHoje = new Date(inicioHoje.getTime() + 86_400_000)

  const salao = await db.salon.findUnique({
    where: { id: salonId },
    select: { nome: true, slug: true, horaAbertura: true, horaFechamento: true },
  })
  if (!salao) {
    return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })
  }

  const [agendamentosHoje, totalAtendidos, saldoInfo] = await Promise.all([
    db.agendamento.count({
      where: {
        profissionalId,
        salonId,
        dataHora: { gte: inicioHoje, lt: fimHoje },
        status: { notIn: [AGENDAMENTO_STATUS.CANCELADO, ...STATUS_NAO_COMPARECEU_COMPATIVEIS] },
      },
    }),
    db.agendamento.count({
      where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO },
    }),
    db.saldoProfissional.findUnique({
      where: { profissionalId },
      select: { saldoAPagar: true },
    }),
  ])

  // Servicos que este profissional ja executou
  const servicosExecutados = await db.agendamento.findMany({
    where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO },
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
