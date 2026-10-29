import { z } from 'zod'
import { assertActiveIdentity } from '@/modules/identidade'
import { ConflictError, ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { IAgendaCommandsFactory } from '../ports/AgendaTx'
import type { AgendaActor } from '../ports/IAgendaRepository'
const schema = z.object({ok:z.boolean(),status:z.string()})
const codec = {encode:(x:z.infer<typeof schema>)=>schema.parse(x),decode:(x:unknown)=>schema.parse(x)}
export class DesfazerNoShowUseCase {
 constructor(private readonly factory:IAgendaCommandsFactory) {}
 execute(actor:AgendaActor,id:string,operationId:string) {
  if (actor.role!=='gestor') throw new ForbiddenError()
  const userId=actor.actorId.replace(/^user:/,'')
  const runner=this.factory.forActor(actor)
  return runner.execute({salonId:actor.salonId,actorId:actor.actorId,operationScope:`agenda:desfazer-no-show:${id}`,operationId,input:{id}},codec,{
   authorize:async tx=>{assertActiveIdentity({userId,salonId:actor.salonId,role:'gestor',profissionalId:null},await tx.activeIdentity(userId)); if (!await tx.loadBooking(id)) throw new NotFoundError('Agendamento nao encontrado')},
   mutate:async tx=>{
    const a=await tx.loadBooking(id)
    if (!a) throw new NotFoundError('Agendamento nao encontrado')
    if (!['nao_compareceu','no_show','nao-compareceu'].includes(a.status)) throw new ConflictError('Agendamento nao esta marcado como falta')
    const previous=await tx.lastNoShowStatus?.(id)
    if (!previous || !['agendado','confirmado','em_andamento','em_atendimento'].includes(previous)) throw new ConflictError('Estado anterior da falta indisponivel')
    const now=new Date()
    await tx.changeBooking(id,{status:previous,noShowDesfeitoEm:now})
    return {result:{ok:true,status:previous},events:[{eventType:'agendamento.nao-compareceu',schemaVersion:1,salonId:actor.salonId,aggregateType:'Agendamento',aggregateId:id,occurredAt:now,payload:{salonId:actor.salonId,agendamentoId:id,profissionalId:a.profissionalId,acao:'desfeito',statusAnterior:previous,usuarioId:userId}}]}
   },
  })
 }
}
