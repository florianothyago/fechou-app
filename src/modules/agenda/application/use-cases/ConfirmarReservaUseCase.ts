import { z } from 'zod'
import { assertActiveIdentity } from '@/modules/identidade'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { IAgendaCommandsFactory } from '../ports/AgendaTx'
import type { AgendaActor } from '../ports/IAgendaRepository'
const schema=z.object({ok:z.literal(true),confirmadoEm:z.string()})
const codec={encode:(r:z.infer<typeof schema>)=>r,decode:(r:unknown)=>schema.parse(r)}
export class ConfirmarReservaUseCase {
 constructor(private readonly factory:IAgendaCommandsFactory,private readonly clock=()=>new Date()){}
 execute(actor:AgendaActor,id:string,operationId:string){
  const authorize=async(tx:import('../ports/AgendaTx').AgendaTx)=>{
   if(actor.role==='public') {const a=await tx.loadBooking(id);if(!a||actor.bookingId!==id||a.publicActorId!==actor.actorId||a.salonId!==actor.salonId) throw new ForbiddenError()}
   else {if(actor.role!=='gestor'&&actor.role!=='recepcionista') throw new ForbiddenError();const userId=actor.actorId.replace(/^user:/,'');assertActiveIdentity({userId,salonId:actor.salonId,role:actor.role,profissionalId:actor.profissionalId??null},await tx.activeIdentity(userId))}
  }
  return this.factory.forActor(actor).execute({salonId:actor.salonId,actorId:actor.actorId,operationScope:`agenda:confirmar:${id}`,operationId,input:{id}},codec,{
   authorize,
   mutate:async tx=>{
    const a=await tx.loadBooking(id)
    if(!a) throw new NotFoundError()
    if(!['agendado','confirmado'].includes(a.status)) throw new ValidationError('Reserva não pode ser confirmada neste estado')
    if(a.confirmadoEm) return {result:{ok:true as const,confirmadoEm:a.confirmadoEm.toISOString()},events:[]}
    const now=this.clock()
    await tx.changeBooking(id,{confirmadoEm:now,confirmadoPor:actor.role==='public'?'cliente':'salao'})
    return {result:{ok:true as const,confirmadoEm:now.toISOString()},events:[{eventType:'agendamento.confirmado' as const,schemaVersion:1 as const,salonId:actor.salonId,aggregateType:'Agendamento' as const,aggregateId:id,occurredAt:now,payload:{salonId:actor.salonId,agendamentoId:id,profissionalId:a.profissionalId}}]}
   },
  })
 }
}
