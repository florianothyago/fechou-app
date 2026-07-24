import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'
import { AGENDAMENTO_STATUS } from '@/lib/agendamento-status'

export const dynamic = 'force-dynamic'

/**
 * GET /api/profissional/servicos
 * Retorna servicos que o profissional ja executou + todos os servicos do salao
 */
export async function GET(request: Request) {
  const profissionalId = getProfissionalId(request)
  const salonId = getSalonId(request)

  if (!profissionalId) {
    return NextResponse.json({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const [profissional, salao] = await Promise.all([
    db.profissional.findFirst({ where: { id: profissionalId, salonId, ativo: true }, select: { id: true } }),
    db.salon.findUnique({ where: { id: salonId }, select: { id: true } }),
  ])
  if (!profissional) return NextResponse.json({ erro: 'Profissional inativa ou nao encontrada' }, { status: 404 })
  if (!salao) return NextResponse.json({ erro: 'Salao nao encontrado' }, { status: 404 })

  // Busca servicos que este profissional ja executou (com contagem)
  const servicosComHistorico = await db.agendamento.groupBy({
    by: ['servicoId'],
    where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO },
    _count: { id: true },
  })

  const servicosIds = servicosComHistorico.map(s => s.servicoId)

  // Busca dados dos servicos
  const servicosDetalhe = servicosIds.length > 0
    ? await db.servico.findMany({
        where: { id: { in: servicosIds }, salonId, ativo: true },
        select: { id: true, nome: true, precoBase: true, duracaoMinutos: true },
        orderBy: { nome: 'asc' },
      })
    : []

  // Monta lista com contagem de execucoes
  const servicosVinculados = servicosDetalhe.map(s => ({
    ...s,
    totalExecucoes: servicosComHistorico.find(sc => sc.servicoId === s.id)?._count.id || 0,
  }))

  // Total de servicos disponiveis no salao
  const totalServicosSalao = await db.servico.count({ where: { salonId, ativo: true } })

  return NextResponse.json({
    servicos: servicosVinculados,
    totalServicosSalao,
  })
}
