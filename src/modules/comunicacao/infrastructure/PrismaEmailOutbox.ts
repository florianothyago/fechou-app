import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { exigirAppUrl } from '@/shared/config/runtime'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { appendEvents } from '@/shared/events/transactional-outbox'
import { PrismaComunicacaoTx } from './PrismaComunicacaoTx'
import { tokenDescadastro } from './EmailDescadastro'
import type { EmailGateway,EmailOutboxPort } from '../application/use-cases/EmailV3'
import { EmailOutbox } from '../application/use-cases/EmailV3'
export class PrismaEmailOutbox implements EmailOutboxPort{
 private readonly publicBaseUrl: string | null
 constructor(publicBaseUrl: string | null) {
  this.publicBaseUrl = process.env.NODE_ENV === 'production' ? exigirAppUrl() : publicBaseUrl
 }
 async claim(salonId:string,owner:string,now:Date){return withSerializableTx(db,async tx=>{
  const [item]=await tx.$queryRaw<Array<{id:string}>>(Prisma.sql`SELECT id FROM mensagens_disparo WHERE salon_id=${salonId} AND canal='EMAIL' AND status='PENDENTE' AND resultado_incerto=false ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1`)
  if(!item)return null
  const row=await tx.mensagemDisparo.findFirstOrThrow({where:{id:item.id,salonId},include:{cliente:true,salon:true}})
  const port=new PrismaComunicacaoTx(tx,salonId),eligibilidade=await port.eligibility(row.clienteId)
  const sourceId=row.chaveIdempotencia.startsWith('hook:')?row.chaveIdempotencia.split(':').at(-2)??null:null
  const appointment=row.agendamentoId?await port.deliveryAppointment(row.agendamentoId,sourceId):null
  const fonte=appointment?.sourceEvent?{tipo:appointment.sourceEvent.eventType,payload:(appointment.sourceEvent.payload??{}) as Record<string,unknown>,appointment,ocorridoEm:new Date(appointment.sourceEvent.occurredAt),timeZone:row.salon.timeZone}:null
  const modelo=await port.modelo(row.tipo,'EMAIL')
  const motivoBloqueio=modelo&&!modelo.ativo?'MODELO_DESATIVADO':!eligibilidade?'CLIENTE_NAO_ENCONTRADO':row.emailDestino!==row.cliente.email?'DESTINO_ALTERADO':row.agendamentoId&&!appointment?'AGENDAMENTO_REMOVIDO':null
  let unsubscribeUrl:string|null=null
  if(this.publicBaseUrl){const url=new URL('/api/email/descadastrar',this.publicBaseUrl);if(url.protocol!=='https:'&&url.hostname!=='localhost')throw new Error('URL pública de e-mail inválida');url.searchParams.set('token',await tokenDescadastro(salonId,row.clienteId));unsubscribeUrl=url.toString()}
  await tx.mensagemDisparo.update({where:{id:row.id,salonId},data:{status:'PROCESSANDO',leaseOwner:owner,leaseUntil:new Date(now.getTime()+30000),attempts:{increment:1}}})
  return {id:row.id,salonId,clienteId:row.clienteId,email:row.emailDestino,nomeSalao:row.salon.nome,texto:row.conteudo,tipo:row.tipo,optOut:row.cliente.optOutComunicacao||row.cliente.optOutEmail,key:row.chaveIdempotencia,owner,unsubscribeUrl,motivoBloqueio,eligibilidade,fonte}
 })}
 async finalizar(m:import('../application/use-cases/EmailV3').EmailPendente,result:{status:string;motivo?:string;provedorMensagemId?:string},now:Date){return withSerializableTx(db,async tx=>{
  const updated=await tx.mensagemDisparo.updateMany({where:{id:m.id,salonId:m.salonId,status:'PROCESSANDO',leaseOwner:m.owner,leaseUntil:{gt:now}},data:{status:result.status,motivoStatus:result.motivo??null,provedorMensagemId:result.provedorMensagemId??null,enviadoEm:result.status==='ENVIADO'?now:null,resultadoIncerto:result.motivo==='RESEND_RESULTADO_INCERTO',leaseOwner:null,leaseUntil:null,nextAttemptAt:null}})
  if(updated.count!==1)return false
  if(result.status==='ENVIADO'||result.status==='FALHOU')await appendEvents(tx,{salonId:m.salonId,actorId:'system:email'},'email:envio',m.id,[{eventType:'mensagem.status',schemaVersion:1,salonId:m.salonId,aggregateType:'MensagemDisparo',aggregateId:m.id,occurredAt:now,payload:{salonId:m.salonId,mensagemId:m.id,status:result.status}}])
  return true
 })}
}
export function emailOutbox(gateway:EmailGateway,publicBaseUrl:string|null){return new EmailOutbox(new PrismaEmailOutbox(publicBaseUrl),gateway)}
export function novoEmailWorkerId(){return `email:${randomUUID()}`}
