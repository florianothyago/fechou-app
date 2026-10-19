
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { DomainError } from '@/shared/errors/domain-errors'
import { asDTO } from './result'

export async function reguasServico_GET(ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,routeParams:Record<string,string>,db:Prisma.TransactionClient){
  const { id } = routeParams
  const salonId = ctx.salonId

  // Verify service belongs to salon
  const servico = await db.servico.findFirst({ where: { id, salonId } })
  if (!servico) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

  const reguas = await db.reguaComissao.findMany({
    where: { servicoId: id },
    orderBy: { nome: 'asc' },
  })
  return asDTO(reguas.map(r => ({
    id: r.id,
    nome: r.nome,
    percentualA: r.percentualA,
    percentualB: r.percentualB,
    percentualC: r.percentualC,
  })))

}
