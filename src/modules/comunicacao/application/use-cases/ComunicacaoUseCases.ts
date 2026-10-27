import { ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { requireRole } from '@/shared/http/tenant-context'
import { randomUUID } from 'node:crypto'
import type { CommunicationInput,GatewayResult,IComunicacaoRepository,MessagingGateway } from '../ports/IComunicacaoRepository'
export class ComunicacaoUseCases{
 constructor(private readonly repo:IComunicacaoRepository,private readonly gateway:MessagingGateway,private readonly clock:()=>Date=()=>new Date()){}
 async process(ctx:TenantRequestContext,limit=25){
  requireRole(ctx,['gestor']);const owner=randomUUID();const count=Math.max(1,Math.min(100,Number(limit)||25));let processed=0,sent=0,failed=0
  for(let i=0;i<count;i++){
   const claim=await this.repo.claimEvent(ctx.salonId,owner,this.clock());if(!claim)break
   try{await this.repo.planHook(ctx.salonId,claim,this.clock());processed++}catch{await this.repo.failClaim(ctx.salonId,claim,'PLANEJAMENTO_FALHOU',this.clock());failed++}
  }
  for(let i=0;i<count;i++){
   const message=await this.repo.claimMessage(ctx.salonId,owner,this.clock());if(!message)break
   if(message.skip)continue
   let result:GatewayResult
   try{result=await this.gateway.send({url:message.webhookUrl,secret:message.webhookSecret,key:message.chaveIdempotencia,payload:{id:message.id,salonId:ctx.salonId,tipo:message.tipo,telefone:message.telefoneDestino,conteudo:message.conteudo}})}catch{result={ok:false,error:'RESULTADO_INCERTO',uncertain:true}}
   if(await this.repo.completeMessage(ctx.salonId,message,result,this.clock())){if(result.ok)sent++;else failed++}
  }
  return {processados:processed,enviados:sent,falhas:failed}
 }
 async send(ctx:TenantRequestContext,input:CommunicationInput,key:string){
  requireRole(ctx,['gestor'])
  if(typeof input.conteudo!=='string'||!input.conteudo.trim()||input.conteudo.length>1600)throw new ValidationError('Mensagem deve conter entre 1 e 1600 caracteres')
  if(!['DIRETA','PROMOCAO','REATIVACAO'].includes(input.tipo))throw new ValidationError('Tipo de comunicação inválido')
  if(input.tipo==='PROMOCAO'&&(!input.nome||typeof input.nome!=='string'))throw new ValidationError('Nome da campanha obrigatório')
  const prepared=await this.repo.prepare(ctx,input,key,this.clock())
  const processing=await this.process(ctx)
  return {...prepared,...processing}
 }
 list(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.list(ctx)}
 campaigns(ctx:TenantRequestContext){requireRole(ctx,['gestor']);return this.repo.campaigns(ctx)}
 async reminders(ctx:TenantRequestContext,key:string){requireRole(ctx,['gestor']);const emitted=await this.repo.reminders(ctx,key,this.clock());return {emissao:emitted,...await this.process(ctx)}}
}
