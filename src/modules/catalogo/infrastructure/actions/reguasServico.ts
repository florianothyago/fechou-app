import type { CatalogoId } from '../../application/ports/CatalogoContracts'

import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { Prisma } from '@prisma/client'
import { asDTO } from './result'

export async function reguasServico_GET(ctx:TenantRequestContext,input:CatalogoId,db:Prisma.TransactionClient){
  const { id } = input
  const salonId = ctx.salonId

  // Verify service belongs to salon
  const servico = await db.servico.findFirst({ where: { id, salonId } })
  if (!servico) return asDTO({ erro: 'Servico nao encontrado' }, { status: 404 })

  const reguas = await db.reguaComissao.findMany({
    where: { OR:[{servicoId:id,servico:{salonId}},{salonId,servicos:{some:{salonId,servicoId:id}}}] },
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
