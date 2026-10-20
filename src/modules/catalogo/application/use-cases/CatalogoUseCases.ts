import type {TenantRequestContext} from '@/shared/http/tenant-context'
import {requireRole} from '@/shared/http/tenant-context'
import {validRule,validCatalogInput} from '../../domain/CatalogPolicy'
import type {ICatalogoRepository} from '../ports/ICatalogoRepository'
export class CatalogoUseCases{
 constructor(private readonly repo:ICatalogoRepository){}
 execute(resource:string,method:string,ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,params:Record<string,string>){
  requireRole(ctx,resource==='servicosProfissional'?['profissional']:['gestor'])
  if(method!=='GET'&&method!=='DELETE'){
   validCatalogInput(input)
   if(resource==='reguas'&&['percentualA','percentualB','percentualC'].some(k=>input[k]!==undefined))validRule(input.percentualA??0,input.percentualB??0,input.percentualC??0)
  }
  return this.repo.execute(resource,method,ctx,input,query,params)
 }
}
