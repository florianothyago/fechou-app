import { expect,it } from 'vitest'
import { planHookOnTx } from '@/modules/comunicacao/application/use-cases/ComunicacaoUseCases'
it('agradecimento usa link de retorno também para reserva feita no balcão',async()=>{
 const now=new Date('2026-10-30T12:00Z'),salon={id:'s',nome:'Studio',slug:'studio',timeZone:'UTC',cicloRetornoPadraoDias:60,cooldownPromoDias:15,webhookUrl:null,webhookSecret:null},customer={id:'c',salonId:'s',nome:'Ana',telefone:'11999999999',ativo:true,optOutComunicacao:false}
 let content=''
 const tx={heldEvent:async()=>true,bookingForHook:async()=>({id:'a',salonId:'s',clienteId:'c',profissionalId:'p',publicActorId:null,status:'finalizado',dataHora:now,cliente:customer,profissional:{salonId:'s'},servico:{salonId:'s',nome:'Corte'},salon}),eligibility:async()=>({customer,salon,appointments:[],lastPromotionSentAt:null}),criarLinkRetorno:async()=> 'https://app.test/studio/agendar?de-novo=token',upsertHook:async(m:{conteudo:string})=>{content=m.conteudo},completeEvent:async()=>{}} as unknown as import('@/modules/comunicacao/application/ports/ComunicacaoTx').ComunicacaoTx
 const claim={eventId:'e',aggregateId:'a',eventType:'atendimento.concluido' as const,payload:{},occurredAt:now,leaseOwner:'w'}
 expect(await planHookOnTx(tx,'s',claim,now)).toMatchObject({skipped:false})
 expect(content).toContain('/studio/agendar?de-novo=token')
})
