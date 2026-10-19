import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { catalog } from './catalog'
export async function publicCatalog(ctx:TenantRequestContext|null,query:URLSearchParams){
  const data=await catalog(ctx,query)
  return {salon:{id:data.id,nome:data.nome},profissionais:data.profissionais,servicos:data.servicos}
}
