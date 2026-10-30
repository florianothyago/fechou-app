import { Webhook } from 'svix'
import { z } from 'zod'
import { UnauthorizedError,ValidationError } from '@/shared/errors/domain-errors'
const schema=z.object({type:z.string(),data:z.object({email_id:z.string().min(1)})})
export function verificarWebhookEmail(raw:string,headers:Record<string,string>,secret:string){
 try{
  new Webhook(secret).verify(raw,headers)
  const body=schema.parse(JSON.parse(raw))
  const eventId=headers['svix-id']
  if(!eventId)throw new Error('id ausente')
  return {eventId,provedorId:body.data.email_id,tipo:body.type}
 }catch(error){if(error instanceof z.ZodError)throw new ValidationError('Evento de e-mail inválido');throw new UnauthorizedError('Assinatura de webhook inválida')}
}
