import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getProfissionalId, getSalonId } from '@/lib/auth'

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

  // Busca servicos que este profissional ja executou (com contagem)
  const servicosComHistorico = await db.agendamento.groupBy({
    by: ['servicoId'],
    where: { profissionalId, salonId, status: 'finalizado' },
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