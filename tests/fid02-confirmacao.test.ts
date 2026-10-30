import { expect, it } from 'vitest'
import { ConfirmarReservaUseCase } from '@/modules/agenda/application/use-cases/ConfirmarReservaUseCase'
import type { AgendaTx, IAgendaCommandsFactory } from '@/modules/agenda/application/ports/AgendaTx'
import type { DomainEventDraft, DurableCommand, OperationCallbacks, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
it('confirma uma única vez e publica evento; grant alheio e profissional são recusados',async()=>{
 let confirmadoEm:Date|null=null,confirmadoPor:string|undefined
 const events:DomainEventDraft[]=[]
 const tx={loadBooking:async()=>({id:'a',salonId:'s',publicActorId:'public:c',profissionalId:'p',status:'agendado',confirmadoEm}),activeIdentity:async()=>({userId:'u',salonId:'s',papel:'gestor',profissionalId:null,professionalSalonId:null,professionalActive:null}),changeBooking:async(_id:string,data:{confirmadoEm:Date;confirmadoPor:string})=>{confirmadoEm=data.confirmadoEm;confirmadoPor=data.confirmadoPor}} as unknown as AgendaTx
 const factory:IAgendaCommandsFactory={forActor:()=>({execute:async<R>(_c:DurableCommand,_codec:ReceiptCodec<R>,fn:OperationCallbacks<AgendaTx,R>)=>{await fn.authorize(tx);const out=await fn.mutate(tx);events.push(...out.events);return out.result}})}
 const uc=new ConfirmarReservaUseCase(factory,()=>new Date('2026-10-30T12:00:00Z'))
 const actor={salonId:'s',actorId:'public:c',role:'public' as const,bookingId:'a'}
 expect(await uc.execute(actor,'a','1')).toMatchObject({ok:true,confirmadoEm:'2026-10-30T12:00:00.000Z'})
 await uc.execute(actor,'a','2')
 expect(events.map(e=>e.eventType)).toEqual(['agendamento.confirmado'])
 expect(confirmadoPor).toBe('cliente')
 await expect(uc.execute({...actor,actorId:'alheio'},'a','3')).rejects.toMatchObject({statusCode:403})
 await expect(uc.execute({...actor,role:'profissional',profissionalId:'p'},'a','4')).rejects.toMatchObject({statusCode:403})
})
