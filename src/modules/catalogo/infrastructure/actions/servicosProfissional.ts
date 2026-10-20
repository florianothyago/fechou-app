import { AGENDAMENTO_STATUS } from '@/lib/agendamento-status'
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function servicosProfissional_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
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

  return asDTO({
    servicos: servicosVinculados,
    totalServicosSalao,
  })

}
