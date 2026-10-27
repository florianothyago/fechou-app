import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AgendaQuery,IAgendaReadRepository } from '../ports/IAgendaReadRepository'
import { catalog } from './catalog'
export async function publicCatalog(ctx:TenantRequestContext|null,query:AgendaQuery,repo:IAgendaReadRepository){
  const data=await catalog(ctx,query,repo)
  return {salon:{id:data.id,nome:data.nome},profissionais:data.profissionais,servicos:data.servicos}
}
