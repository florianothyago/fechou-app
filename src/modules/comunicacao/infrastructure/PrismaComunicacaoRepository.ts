import { db } from '@/lib/db'
import { retention } from '@/modules/clientes'
import { ForbiddenError,NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { executeOperation,type EventDraft } from '@/shared/events/transactional-outbox'
import { bookingGrant } from '@/shared/http/public-booking'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { Prisma,type Cliente,type Salon } from '@prisma/client'
import { z } from 'zod'
import type { ClaimedMessage,CommunicationInput,EventClaim,GatewayResult,IComunicacaoRepository,MessageClaim } from '../application/ports/IComunicacaoRepository'
import { hookValidity,messageEligibility,normalizeWhatsApp,renderHook,whatsAppLink } from '../domain/MessagePolicy'
const preparedSchema=z.object({campanhaId:z.string().nullable(),links:z.array(z.object({id:z.string(),clienteId:z.string(),nome:z.string(),waMeUrl:z.string(),status:z.string(),motivoStatus:z.string().nullable()})),bloqueados:z.number()})
const consumerId='comunicacao-v1'
const lease=(now:Date)=>new Date(now.getTime()+30000)
const promotion=(type:string)=>['PROMOCAO','REATIVACAO'].includes(type)
export class PrismaComunicacaoRepository implements IComunicacaoRepository{
 async claimEvent(salonId:string,owner:string,now:Date){
  return withSerializableTx(db,async tx=>{
   const [row]=await tx.$queryRaw<Array<{eventId:string}>>(Prisma.sql`
    SELECT e.event_id AS "eventId" FROM domain_event_outbox e
    LEFT JOIN outbox_consumptions c ON c.event_id=e.event_id AND c.salon_id=e.salon_id AND c.consumer_id=${consumerId}
    WHERE e.salon_id=${salonId} AND (c.event_id IS NULL OR (c.status='PROCESSANDO' AND c.lease_until<=${now} AND c.attempts<5))
    ORDER BY e.created_at,e.event_id FOR UPDATE OF e SKIP LOCKED LIMIT 1`)
   if(!row)return null
   const event=await tx.domainEventOutbox.findFirstOrThrow({where:{salonId,eventId:row.eventId}})
   const key={salonId,consumerId,eventId:row.eventId}
   await tx.outboxConsumption.upsert({where:{salonId_consumerId_eventId:key},create:{...key,leaseOwner:owner,leaseUntil:lease(now)},update:{leaseOwner:owner,leaseUntil:lease(now),attempts:{increment:1}}})
   return {...event,leaseOwner:owner}
  })
 }
 private async held(tx:Prisma.TransactionClient,salonId:string,claim:EventClaim,now:Date){
  return tx.outboxConsumption.findFirst({where:{salonId,consumerId,eventId:claim.eventId,leaseOwner:claim.leaseOwner,leaseUntil:{gte:now},status:'PROCESSANDO'}})
 }
 private async eligibility(tx:Prisma.TransactionClient,salon:Salon,customer:Cliente,tipo:string,now:Date){
  const appointments=await tx.agendamento.findMany({where:{salonId:salon.id,clienteId:customer.id},select:{dataHora:true,status:true}})
  const last=await tx.mensagemDisparo.findFirst({where:{salonId:salon.id,clienteId:customer.id,tipo:{in:['PROMOCAO','REATIVACAO']},status:'ENVIADO',enviadoEm:{not:null}},orderBy:{enviadoEm:'desc'}})
  const future=appointments.some(a=>['agendado','confirmado','em_andamento','em_atendimento'].includes(a.status)&&a.dataHora>now)
  const retentionResult=retention({ativo:customer.ativo,optOutComunicacao:customer.optOutComunicacao,telefone:customer.telefone,datasVisitasFinalizadasUTC:appointments.filter(a=>a.status==='finalizado').map(a=>a.dataHora),temAgendamentoFuturoAtivo:future,dataUltimoDisparoPromoOuReativacaoUTC:last?.enviadoEm??null,hojeUTC:now,cicloDefaultSalaoDias:salon.cicloRetornoPadraoDias,cooldownDias:salon.cooldownPromoDias})
  return messageEligibility({tipo,telefone:customer.telefone,ativo:customer.ativo,optOut:customer.optOutComunicacao,futuro:future,lastPromo:last?.enviadoEm??null,now,cooldownDias:salon.cooldownPromoDias,retentionEligible:retentionResult.elegivel})
 }
 async planHook(salonId:string,claim:EventClaim,now:Date){
  return withSerializableTx(db,async tx=>{
   if(!await this.held(tx,salonId,claim,now))return {skipped:true,reason:'LEASE_PERDIDO'}
   const a=await tx.agendamento.findFirst({where:{id:claim.aggregateId,salonId},include:{cliente:true,profissional:true,servico:true,salon:true}})
   let reason:string|null=!a?'AGENDAMENTO_REMOVIDO':null
   if(a){
    if(a.cliente.salonId!==salonId||a.profissional.salonId!==salonId||a.servico.salonId!==salonId)throw new ForbiddenError('Relacionamento de comunicação fora do salão')
    const payload=claim.payload as Record<string,unknown>
    reason=hookValidity(claim.eventType,payload,a,new Date(claim.occurredAt),now)
    if(payload.clienteId&&payload.clienteId!==a.clienteId)reason='RELACIONAMENTO_ALTERADO'
    if(!reason){
     const tipo=({'agendamento.criado':'CONFIRMACAO','agendamento.lembrete':'LEMBRETE','agendamento.alterado':'ALTERACAO','atendimento.concluido':'POS_ATENDIMENTO'} as Record<string,string>)[claim.eventType]
     const blocked=await this.eligibility(tx,a.salon,a.cliente,tipo,now)
     const grant=a.publicActorId?await bookingGrant(a.publicActorId,salonId,a.id):null
     const origin=process.env.APP_URL??'http://localhost:3000'
     const link=grant?`${origin}/${a.salon.slug}/reagendar/${a.id}?token=${encodeURIComponent(grant)}`:''
     const content=payload.motivo==='cancelado'?`Agendamento cancelado: ${a.cliente.nome}, ${a.servico.nome}, ${a.salon.nome}.`:renderHook(tipo,{cliente:a.cliente.nome,servico:a.servico.nome,data:a.dataHora,salon:a.salon.nome,link})
     const key=`hook:${consumerId}:${claim.eventId}`
     await tx.mensagemDisparo.upsert({where:{salonId_chaveIdempotencia:{salonId,chaveIdempotencia:key}},create:{salonId,clienteId:a.clienteId,agendamentoId:a.id,tipo,canal:a.salon.webhookUrl?'WEBHOOK':'WHATSAPP_LINK',telefoneDestino:normalizeWhatsApp(a.cliente.telefone)??'',conteudo:content,waMeUrl:whatsAppLink(a.cliente.telefone,content),nextAttemptAt:now,status:blocked?'BLOQUEADO_REGRA':'PENDENTE',motivoStatus:blocked,chaveIdempotencia:key},update:{}})
     reason=blocked
    }
   }
   await tx.outboxConsumption.updateMany({where:{salonId,consumerId,eventId:claim.eventId,leaseOwner:claim.leaseOwner,status:'PROCESSANDO'},data:{status:'CONCLUIDO',reason,processedAt:now}})
   return {skipped:!!reason,reason}
  })
 }
 async failClaim(salonId:string,claim:EventClaim,reason:string,now:Date){
  await withSerializableTx(db,async tx=>{await tx.outboxConsumption.updateMany({where:{salonId,consumerId,eventId:claim.eventId,leaseOwner:claim.leaseOwner,status:'PROCESSANDO'},data:{reason,leaseUntil:new Date(now.getTime()+60000)}})})
 }
 async claimMessage(salonId:string,owner:string,now:Date):Promise<MessageClaim|null>{
  return withSerializableTx(db,async tx=>{
   const [row]=await tx.$queryRaw<Array<{id:string}>>(Prisma.sql`
    SELECT id FROM mensagens_disparo WHERE salon_id=${salonId} AND canal='WEBHOOK' AND attempts<5 AND resultado_incerto=false
    AND ((status IN ('PENDENTE','FALHOU') AND next_attempt_at<=${now}) OR (status='PROCESSANDO' AND lease_until<=${now}))
    ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1`)
   if(!row)return null
   const message=await tx.mensagemDisparo.findFirstOrThrow({where:{id:row.id,salonId}})
   await tx.$queryRaw`SELECT id FROM clientes WHERE id=${message.clienteId} AND salon_id=${salonId} FOR UPDATE`
   const customer=await tx.cliente.findFirstOrThrow({where:{id:message.clienteId,salonId}})
   const salon=await tx.salon.findUniqueOrThrow({where:{id:salonId}})
   let blocked=await this.eligibility(tx,salon,customer,message.tipo,now)
   if(normalizeWhatsApp(customer.telefone)!==message.telefoneDestino)blocked='DESTINO_ALTERADO'
   if(!blocked&&message.agendamentoId){
    const appointment=await tx.agendamento.findFirst({where:{id:message.agendamentoId,salonId}})
    if(!appointment){
     blocked='AGENDAMENTO_REMOVIDO'
    }else if(appointment.clienteId!==message.clienteId){
     blocked='RELACIONAMENTO_ALTERADO'
    }else{
     const prefix=`hook:${consumerId}:`
     const eventId=message.chaveIdempotencia.startsWith(prefix)?message.chaveIdempotencia.slice(prefix.length):null
     const sourceEvent=eventId?await tx.domainEventOutbox.findFirst({where:{salonId,eventId}}):null
     if(sourceEvent){
      blocked=hookValidity(sourceEvent.eventType,sourceEvent.payload as Record<string,unknown>,appointment,new Date(sourceEvent.occurredAt),now)
     }else{
      const syntheticType=({'CONFIRMACAO':'agendamento.criado','LEMBRETE':'agendamento.lembrete','ALTERACAO':'agendamento.alterado','POS_ATENDIMENTO':'atendimento.concluido'} as Record<string,string>)[message.tipo]??message.tipo
      blocked=hookValidity(syntheticType,{},appointment,message.createdAt,now)
     }
    }
   }
   if(promotion(message.tipo)&&await tx.mensagemDisparo.findFirst({where:{salonId,clienteId:customer.id,id:{not:message.id},tipo:{in:['PROMOCAO','REATIVACAO']},status:'PROCESSANDO',leaseUntil:{gt:now}}}))blocked='ENVIO_PROMOCIONAL_EM_CURSO'
   if(blocked){await tx.mensagemDisparo.update({where:{id:message.id,salonId},data:{status:'BLOQUEADO_REGRA',motivoStatus:blocked}});return {skip:true}}
   if(!salon.webhookUrl){await tx.mensagemDisparo.update({where:{id:message.id,salonId},data:{canal:'WHATSAPP_LINK',status:'PENDENTE'}});return {skip:true}}
   const updated=await tx.mensagemDisparo.update({where:{id:message.id,salonId},data:{status:'PROCESSANDO',leaseOwner:owner,leaseUntil:lease(now),attempts:{increment:1}}})
   return {...updated,webhookUrl:salon.webhookUrl,webhookSecret:salon.webhookSecret}
  })
 }
 async completeMessage(salonId:string,message:ClaimedMessage,result:GatewayResult,now:Date){
  return withSerializableTx(db,async tx=>{
   const updated=await tx.mensagemDisparo.updateMany({where:{id:message.id,salonId,leaseOwner:message.leaseOwner,leaseUntil:{gte:now},status:'PROCESSANDO'},data:{status:result.ok?'ENVIADO':'FALHOU',erroDetalhe:result.error??null,resultadoIncerto:result.uncertain??false,enviadoEm:result.ok?now:null,leaseOwner:null,leaseUntil:null,nextAttemptAt:!result.ok&&!result.uncertain&&message.attempts<5?new Date(now.getTime()+60000*message.attempts):null}})
   return updated.count===1
  })
 }
 async prepare(ctx:TenantRequestContext,input:CommunicationInput,key:string,now:Date){
  const command={salonId:ctx.salonId,actorId:`user:${ctx.userId}`,operationScope:`crm:${input.tipo}`,operationId:key,input:input as unknown as Prisma.InputJsonValue}
  const result=await executeOperation(db,command,async()=>{},async tx=>{
   const salon=await tx.salon.findUniqueOrThrow({where:{id:ctx.salonId}})
   if(input.tipo==='DIRETA'&&!input.clienteId)throw new ValidationError('clienteId obrigatorio')
   const ids=input.tipo==='DIRETA'?[input.clienteId!]:(input.clienteIds??null)
   if(ids&&(!Array.isArray(ids)||ids.some((id:unknown)=>typeof id!=='string')))throw new ValidationError('Lista de clientes inválida')
   const customers=await tx.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'},...(ids?{id:{in:ids}}:{})}})
   if(ids&&new Set(ids).size!==customers.length)throw new NotFoundError('Cliente nao encontrado')
   const campaign=input.tipo==='PROMOCAO'?await tx.campanhaComunicacao.create({data:{salonId:ctx.salonId,nome:String(input.nome??'Campanha'),conteudo:input.conteudo}}):null
   const links:Array<{id:string;clienteId:string;nome:string;waMeUrl:string;status:string;motivoStatus:string|null}>=[]
   for(const customer of customers){
    const reason=await this.eligibility(tx,salon,customer,input.tipo,now)
    const message=await tx.mensagemDisparo.create({data:{salonId:ctx.salonId,clienteId:customer.id,campanhaId:campaign?.id??null,tipo:input.tipo,canal:salon.webhookUrl?'WEBHOOK':'WHATSAPP_LINK',telefoneDestino:normalizeWhatsApp(customer.telefone)??'',conteudo:input.conteudo,waMeUrl:whatsAppLink(customer.telefone,input.conteudo),nextAttemptAt:now,status:reason?'BLOQUEADO_REGRA':'PENDENTE',motivoStatus:reason,chaveIdempotencia:`manual:${input.tipo}:${key}:${customer.id}`}})
    links.push({id:message.id,clienteId:customer.id,nome:customer.nome,waMeUrl:message.waMeUrl,status:message.status,motivoStatus:message.motivoStatus})
   }
   return {result:{campanhaId:campaign?.id??null,links,bloqueados:links.filter(m=>m.status==='BLOQUEADO_REGRA').length},events:[]}
  })
  return preparedSchema.parse(result)
 }
 list(ctx:TenantRequestContext){return db.mensagemDisparo.findMany({where:{salonId:ctx.salonId},orderBy:{createdAt:'desc'},take:200})}
 campaigns(ctx:TenantRequestContext){return db.campanhaComunicacao.findMany({where:{salonId:ctx.salonId},orderBy:{createdAt:'desc'},take:100})}
 async reminders(ctx:TenantRequestContext,key:string,now:Date){
  const result=await executeOperation(db,{salonId:ctx.salonId,actorId:`user:${ctx.userId}`,operationScope:'crm:reminders',operationId:key,input:{civilDay:now.toISOString().slice(0,10)}},async()=>{},async tx=>{
   const appointments=await tx.agendamento.findMany({where:{salonId:ctx.salonId,status:{in:['agendado','confirmado','em_andamento','em_atendimento']},dataHora:{gt:now,lte:new Date(now.getTime()+86400000)}}})
   const events:EventDraft[]=[]
   for(const a of appointments){
    const source=await tx.domainEventOutbox.findFirst({where:{salonId:ctx.salonId,aggregateId:a.id,eventType:{in:['agendamento.criado','agendamento.alterado']}},orderBy:[{createdAt:'desc'},{eventId:'desc'}]})
    const occurrence=source?.eventId??`legacy:${a.id}:${a.createdAt.toISOString()}`
    if(await tx.domainEventOutbox.findFirst({where:{salonId:ctx.salonId,aggregateId:a.id,eventType:'agendamento.lembrete',payload:{path:['sourceOccurrenceId'],equals:occurrence}}}))continue
    events.push({salonId:ctx.salonId,aggregateType:'Agendamento' as const,aggregateId:a.id,eventType:'agendamento.lembrete' as const,schemaVersion:1 as const,occurredAt:now,payload:{salonId:ctx.salonId,agendamentoId:a.id,clienteId:a.clienteId,profissionalId:a.profissionalId,dataHoraIso:a.dataHora.toISOString(),sourceOccurrenceId:occurrence}})
   }
   return {result:{emitidos:events.length},events}
  })
  return z.object({emitidos:z.number()}).parse(result)
 }
}
