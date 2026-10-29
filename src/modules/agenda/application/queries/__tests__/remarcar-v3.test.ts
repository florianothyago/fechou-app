import { expect, it } from 'vitest'
import { AlterarReservaUseCase } from '../../use-cases/AgendaUseCases'
import type { AgendaTx } from '../../ports/AgendaTx'
import { eventoVisivelParaProfissional } from '@/shared/live'

it('checks the new professional, its availability and publishes both identities', async () => {
 const booking = {id:'a',salonId:'s',profissionalId:'p1',clienteId:'c',servicoId:'svc',dataHora:new Date('2026-10-29T09:00:00Z'),duracaoMinutos:60,status:'agendado',observacoes:null,publicActorId:'public:1',servico:{salonId:'s',duracaoMinutos:60},profissional:{salonId:'s'},cliente:{salonId:'s'},adicionais:[]}
 let enabled=false; let conflict=false; let target=''; let payload:Record<string,unknown>={}
 const tx = {activeIdentity:async()=>({userId:'u',salonId:'s',papel:'gestor',profissionalId:null,professionalSalonId:null,professionalActive:null}),loadBooking:async()=>({...booking}), activeProfessional:async(id:string)=>({id,salonId:'s',ativo:true}), professionalCanDoService:async()=>enabled, loadOpeningHours:async()=>({horaAbertura:480,horaFechamento:1200}),occupied:async(id:string)=>{target=id;return conflict ? [{id:'taken',profissionalId:id,dataHora:new Date('2026-10-29T10:00:00Z'),duracaoMinutos:60,servico:{duracaoMinutos:60},adicionais:[]}] : []},changeBooking:async (_:string,change:object)=>Object.assign(booking,change)} as unknown as AgendaTx
 const factory={forActor:()=>({execute:async (_:unknown,__:unknown,c:{authorize:(tx:AgendaTx)=>Promise<void>;mutate:(tx:AgendaTx)=>Promise<{result:unknown;events:{payload:Record<string,unknown>}[]}>})=>{await c.authorize(tx);const out=await c.mutate(tx);payload=out.events[0]?.payload??{};return out.result}})}
 const actor={salonId:'s',actorId:'user:u',role:'gestor' as const}
 const uc=new AlterarReservaUseCase(factory as never)
 const input={agendamentoId:'a',novaDataHora:'2026-10-29T10:00',profissionalId:'p2'}
 await expect(uc.execute(actor,'reagendar',input,'1')).rejects.toMatchObject({statusCode:400,code:'PROFISSIONAL_NAO_HABILITADA'})
 enabled=true
 await expect(uc.execute({salonId:'s',actorId:'public:1',role:'public',bookingId:'a'},'reagendar',input,'public')).rejects.toMatchObject({statusCode:403})
 conflict=true
 await expect(uc.execute(actor,'reagendar',input,'conflict')).rejects.toMatchObject({statusCode:409})
 expect(booking.profissionalId).toBe('p1')
 conflict=false
 await uc.execute(actor,'reagendar',input,'2')
 expect(target).toBe('p2')
 expect(booking.profissionalId).toBe('p2')
 expect(payload).toMatchObject({profissionalId:'p2',profissionalIdAnterior:'p1'})
 expect(eventoVisivelParaProfissional('Agendamento',payload,'p1')).toBe(true)
 expect(eventoVisivelParaProfissional('Agendamento',payload,'p2')).toBe(true)
 expect(eventoVisivelParaProfissional('Agendamento',payload,'p3')).toBe(false)
})
