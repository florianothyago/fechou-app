import {expect,it} from 'vitest'
import { AlterarReservaUseCase } from '@/modules/agenda/application/use-cases/AgendaUseCases'
it('robô cancela reserva de balcão somente quando telefone e chave pertencem à conversa',async()=>{
 const booking={id:'a',salonId:'s',clienteId:'c',profissionalId:'p',servicoId:'serv',status:'agendado',publicActorId:null,dataHora:new Date('2026-11-03T10:00Z'),cliente:{id:'c',salonId:'s',telefone:'11999999999'},servico:{salonId:'s'},profissional:{salonId:'s'}}
 const tx={botAuthorized:async()=>true,loadBooking:async()=>booking,publicPolicy:async()=>({timeZone:'UTC',limiteCancelamentoLinkMin:1440,contatoSalao:''}),changeBooking:async(_id:string,change:object)=>Object.assign(booking,change)}
 const factory={forActor:()=>({execute:async(_cmd:unknown,_codec:unknown,cb:any)=>{await cb.authorize(tx);return (await cb.mutate(tx)).result}})}
 const uc=new AlterarReservaUseCase(factory as never,{now:()=>new Date('2026-10-30T10:00Z')})
 const actor={salonId:'s',actorId:'bot:test',role:'bot' as const,telefoneConversa:'5511999999999',botKeyHash:'hash'}
 await expect(uc.execute({...actor,telefoneConversa:'5511888888888'},'cancelar',{agendamentoId:'a'},'x')).rejects.toMatchObject({statusCode:404})
 expect((await uc.execute(actor,'cancelar',{agendamentoId:'a'},'y')).status).toBe('cancelado')
})
it('robô respeita limite de cancelamento do link',async()=>{
 const booking={id:'a',salonId:'s',clienteId:'c',profissionalId:'p',servicoId:'serv',status:'agendado',publicActorId:null,dataHora:new Date('2026-10-30T18:00Z'),cliente:{id:'c',salonId:'s',telefone:'11999999999'},servico:{salonId:'s'},profissional:{salonId:'s'}}
 const tx={botAuthorized:async()=>true,loadBooking:async()=>booking,publicPolicy:async()=>({timeZone:'UTC',limiteCancelamentoLinkMin:1440,contatoSalao:'https://wa.me/5511999999999'})}
 const factory={forActor:()=>({execute:async(_cmd:unknown,_codec:unknown,cb:any)=>{await cb.authorize(tx);return (await cb.mutate(tx)).result}})}
 const uc=new AlterarReservaUseCase(factory as never,{now:()=>new Date('2026-10-30T10:00Z')})
 await expect(uc.execute({salonId:'s',actorId:'bot:test',role:'bot',telefoneConversa:'5511999999999',botKeyHash:'hash'},'cancelar',{agendamentoId:'a'},'x')).rejects.toMatchObject({statusCode:409,code:'FORA_DO_PRAZO_LINK'})
})
it('robô cria com origem robo e não aceita telefone diferente da conversa',async()=>{
 const {CriarReservaUseCase}=await import('@/modules/agenda/application/use-cases/AgendaUseCases');let saved:Record<string,unknown>|null=null
 const tx={botAuthorized:async()=>true,salonExists:async()=>true,findCreateReplayBinding:async()=>({receiptExists:false}),activeProfessional:async()=>({id:'p',nome:'Ana'}),activeService:async()=>({id:'s1',nome:'Corte',precoBase:50,duracaoMinutos:30,upsells:[]}),professionalCanDoService:async()=>true,loadOpeningHours:async()=>({horaAbertura:480,horaFechamento:1080}),occupied:async()=>[],activeCustomerByE164:async()=>({id:'c',nome:'Cliente'}),createBooking:async(row:Record<string,unknown>)=>{saved=row;return{id:'a'}},linkExtra:async()=>{}}
 const factory={forActor:()=>({execute:async(_cmd:unknown,_codec:unknown,cb:any)=>{await cb.authorize(tx);return (await cb.mutate(tx)).result}})}
 const uc=new CriarReservaUseCase(factory as never,{create:async()=>''},{now:()=>new Date('2026-10-30T10:00Z')})
 const actor={salonId:'s',actorId:'bot:test',role:'bot' as const,telefoneConversa:'5511999999999',botKeyHash:'hash'},input={profissionalId:'p',servicoId:'s1',dataHora:'2026-11-02T10:00',clienteNome:'Ana',clienteTelefone:'11999999999',origem:'robo'}
 await expect(uc.execute(actor,{...input,clienteTelefone:'11888888888'},'bad')).rejects.toMatchObject({statusCode:403})
 await uc.execute(actor,input,'ok');expect(saved).toMatchObject({clienteId:'c',origem:'robo',publicActorId:'bot:test'})
})
