import { ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import { normalizePhone } from '../../domain/PhoneNormalizer'
import { retention } from '../../domain/RetentionPolicy'
import type { QueueResult } from '../ports/ClientesResults'
import type { IClientesRepository } from '../ports/IClientesRepository'
export class ClientesUseCases{
 constructor(private readonly repo:IClientesRepository){}
 list(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.list(ctx)}
 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}){
  requireRole(ctx,['gestor']);if(!input.nome?.trim())throw new ValidationError('nome e obrigatorio')
  if(input.optOutComunicacao!==undefined&&typeof input.optOutComunicacao!=='boolean')throw new ValidationError('Opt-out inválido')
  return this.repo.save(ctx,{...input,nome:input.nome.trim(),...(input.telefone!==undefined?{telefone:normalizePhone(input.telefone)}:{})})
 }
 history(ctx:TenantRequestContext,id:string){requireRole(ctx,['gestor']);return this.repo.history(ctx,id)}
 async queue(ctx:TenantRequestContext,now=new Date()):Promise<QueueResult>{
  requireRole(ctx,['gestor'])
  const candidates=await this.repo.retentionCandidates(ctx,now)
  const items=candidates.map(({retention:input,...customer})=>({...customer,...retention(input)}))
  return {clientes:items.filter(c=>c.elegivel).sort((a,b)=>b.atrasoRelativo-a.atrasoRelativo),bloqueados:items.filter(c=>!c.elegivel)}
 }
}
