import { db } from '@/lib/db'
import { ConflictError,NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { appendEvents } from '@/shared/events/transactional-outbox'
import { transicaoEmail } from '../application/use-cases/EmailV3'
export async function registrarStatusEmail(event:{eventId:string;provedorId:string;tipo:string}){
 return withSerializableTx(db,async tx=>{
  if(await tx.webhookEmailEvento.findUnique({where:{id:event.eventId}}))return {ok:true,replay:true}
  const rows=await tx.mensagemDisparo.findMany({where:{provedorMensagemId:event.provedorId,canal:'EMAIL'},select:{id:true,salonId:true,status:true},take:2})
  if(!rows.length)throw new NotFoundError('Mensagem de e-mail não encontrada')
  if(rows.length!==1)throw new ConflictError('Identificador do provedor ambíguo')
  const m=rows[0],status=transicaoEmail(m.status,event.tipo)
  await tx.webhookEmailEvento.create({data:{id:event.eventId,salonId:m.salonId,mensagemId:m.id,tipo:event.tipo}})
  if(status){await tx.mensagemDisparo.update({where:{id:m.id,salonId:m.salonId},data:{status}});await appendEvents(tx,{salonId:m.salonId,actorId:'integration:resend'},'email:status',event.eventId,[{eventType:'mensagem.status',schemaVersion:1,salonId:m.salonId,aggregateType:'MensagemDisparo',aggregateId:m.id,occurredAt:new Date(),payload:{salonId:m.salonId,mensagemId:m.id,status}}])}
  return {ok:true,replay:false}
 })
}
