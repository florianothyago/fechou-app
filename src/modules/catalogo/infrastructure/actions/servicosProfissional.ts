import { AGENDAMENTO_STATUS } from '@/lib/agendamento-status'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { Prisma } from '@prisma/client'
import { asDTO } from './result'

export async function servicosProfissional_GET(ctx:TenantRequestContext,db:Prisma.TransactionClient){
  const profissionalId = ctx.profissionalId
  const salonId = ctx.salonId

  if (!profissionalId) {
    return asDTO({ erro: 'Acesso restrito a profissionais' }, { status: 403 })
  }

  const [profissional, salao] = await Promise.all([
    db.profissional.findFirst({ where: { id: profissionalId, salonId, ativo: true }, select: { id: true } }),
    db.salon.findUnique({ where: { id: salonId }, select: { id: true } }),
  ])
  if (!profissional) return asDTO({ erro: 'Profissional inativa ou nao encontrada' }, { status: 404 })
  if (!salao) return asDTO({ erro: 'Salao nao encontrado' }, { status: 404 })

  // BR-PRO-004 (2026-11-17): serviços ativos em que a profissional está habilitada, com execuções finalizadas.
  const habilitacoes = await db.profissionalServico.findMany({
    where: { salonId, profissionalId, servico: { salonId, ativo: true } },
    select: { servico: { select: { id: true, nome: true, precoBase: true, duracaoMinutos: true } } },
  })
  const servicosIds = habilitacoes.map(h => h.servico.id)
  const execucoes = servicosIds.length > 0
    ? await db.agendamento.groupBy({
        by: ['servicoId'],
        where: { profissionalId, salonId, status: AGENDAMENTO_STATUS.FINALIZADO, servicoId: { in: servicosIds } },
        _count: { id: true },
      })
    : []

  const servicosVinculados = habilitacoes
    .map(h => ({ ...h.servico, totalExecucoes: execucoes.find(e => e.servicoId === h.servico.id)?._count.id ?? 0 }))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))

  // Total de servicos disponiveis no salao
  const totalServicosSalao = await db.servico.count({ where: { salonId, ativo: true } })

  return asDTO({
    servicos: servicosVinculados,
    totalServicosSalao,
  })

}
