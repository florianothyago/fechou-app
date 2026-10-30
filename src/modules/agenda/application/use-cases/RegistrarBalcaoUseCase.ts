import { z } from 'zod'
import { assertActiveIdentity } from '@/modules/identidade'
import type { Clock } from '@/shared/application/ports/IDurableOperation'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { AgendaTx, IAgendaCommandsFactory } from '../ports/AgendaTx'
import type { AgendaActor } from '../ports/IAgendaRepository'

const schema = z.object({ id:z.string(), status:z.string(), chegadaEm:z.string().nullable(), iniciadoEm:z.string().nullable() })
const codec = { encode:(x:z.infer<typeof schema>)=>schema.parse(x), decode:(x:unknown)=>schema.parse(x) }
export class RegistrarBalcaoUseCase {
 constructor(private readonly factory: IAgendaCommandsFactory, private readonly clock:Clock = {now:()=>new Date()}) {}
 async execute(actor:AgendaActor, id:string, action:'chegada'|'iniciar', operationId:string) {
  if (!id || actor.role === 'public' || actor.role === 'bot') throw new ForbiddenError()
  const role = actor.role
  const read = async (tx:AgendaTx) => {
   const userId = actor.actorId.startsWith('user:') ? actor.actorId.slice(5) : actor.actorId
   assertActiveIdentity({userId,salonId:actor.salonId,role,profissionalId:actor.profissionalId ?? null},await tx.activeIdentity(userId))
   const a = await tx.loadBooking(id)
   if (!a) throw new NotFoundError('Agendamento nao encontrado')
   if (actor.role === 'profissional' && a.profissionalId !== actor.profissionalId) throw new ForbiddenError()
   if ([a.cliente,a.profissional,a.servico].some(x=>x.salonId!==actor.salonId)) throw new ForbiddenError()
   return a
  }
  return this.factory.forActor(actor).execute({salonId:actor.salonId,actorId:actor.actorId,operationScope:`agenda:${action}:${id}`,operationId,input:{id}},codec,{
   authorize:async tx=>{ await read(tx) },
   mutate:async tx=>{
    const a=await read(tx)
    if (action==='chegada' && a.chegadaEm) return {result:{id,status:a.status,chegadaEm:a.chegadaEm.toISOString(),iniciadoEm:a.iniciadoEm?.toISOString()??null},events:[]}
    if (a.status!=='agendado') throw new ConflictError('Atendimento precisa estar agendado')
    const now=this.clock.now()
    const change = action==='chegada' ? {chegadaEm:now} : {status:'em_atendimento',iniciadoEm:now}
    await tx.changeBooking(id,change)
    const result={id,status:action==='iniciar'?'em_atendimento':a.status,chegadaEm:action==='chegada'?now.toISOString():a.chegadaEm?.toISOString()??null,iniciadoEm:action==='iniciar'?now.toISOString():a.iniciadoEm?.toISOString()??null}
    return {result,events:[{eventType:action==='chegada'?'atendimento.chegada':'atendimento.iniciado',schemaVersion:1 as const,salonId:actor.salonId,aggregateType:'Agendamento' as const,aggregateId:id,occurredAt:now,payload:{salonId:actor.salonId,agendamentoId:id,profissionalId:a.profissionalId}}]}
   },
  })
 }
}
