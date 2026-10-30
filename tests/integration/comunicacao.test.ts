import { POST as campaignApi } from '@/app/api/crm/campanhas/route'
import { db } from '@/lib/db'
import { agenda,agendaActor } from '@/modules/agenda'
import {
  buildMessageCompletion,
  claimMessageOnTx,
  createCommunicationService,
  emitRemindersWithRunner,
  evaluateEligibility,
  planHookOnTx,
  prepareCommunicationWithRunner,
  type ComunicacaoTx,
  type EligibilitySnapshot,
  type PlannedMessage,
} from '@/modules/comunicacao'
import type { DurableCommand, OperationCallbacks, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
import { HttpWebhookMessagingGateway } from '@/modules/comunicacao/infrastructure/HttpWebhookMessagingGateway'
import { PrismaComunicacaoRepository } from '@/modules/comunicacao/infrastructure/PrismaComunicacaoRepository'
import { financeiro } from '@/modules/financeiro'
import { createHmac,randomUUID } from 'node:crypto'
import { createServer,type Server } from 'node:http'
import { afterAll,beforeAll,describe,expect,it } from 'vitest'
import { cleanupSalon,financialFixture } from '../helpers/postgres-fixtures'
const salons:string[]=[],now=new Date('2026-10-19T15:00:00Z')
let server:Server,url='',requests:Array<{key:string;body:string;signature:string}>=[],mode:'ok'|'500'|'timeout'='ok'
async function fixture(){const f=await financialFixture();salons.push(f.salon.id);await db.cliente.update({where:{id:f.cliente.id},data:{telefone:'11988887777'}});await db.salon.update({where:{id:f.salon.id},data:{webhookUrl:url,webhookSecret:'local-provider-test-secret'}});await db.integracaoSalao.create({data:{salonId:f.salon.id,tipo:'WHATSAPP',status:'ATIVA'}});await db.conversaRobo.create({data:{salonId:f.salon.id,telefone:'5511988887777',ultimaEntradaClienteEm:now}});await db.agendamento.update({where:{id:f.agendamento.id},data:{dataHora:new Date('2026-10-20T10:00Z')}});return f}
async function emit(f:Awaited<ReturnType<typeof fixture>>,time='14:00'){
 return agenda.create(agendaActor(f.ctx),{profissionalId:f.profissional.id,servicoId:f.servico.id,clienteId:f.cliente.id,dataHora:`2026-10-20T${time}:00`},randomUUID())
}
const service=(timeout=500)=>createCommunicationService(new HttpWebhookMessagingGateway({enabled:true,allowLoopback:true,timeoutMs:timeout}),()=>now)
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION!=='1')('WP-006 PostgreSQL consumer with local HTTP provider only',()=>{
 beforeAll(async()=>{
  server=createServer((req,res)=>{let body='';req.on('data',chunk=>{body+=chunk});req.on('end',()=>{requests.push({key:String(req.headers['idempotency-key']),body,signature:String(req.headers['x-fechou-signature'])});if(mode==='timeout')return;res.statusCode=mode==='500'?500:200;res.end('{}')})})
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));url=`http://127.0.0.1:${(server.address() as {port:number}).port}`
 })
 afterAll(async()=>{server?.closeAllConnections();if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));for(const id of salons)await cleanupSalon(id);await db.$disconnect()})
 it('EC-WP6-01/E-12: two workers consume once, confirmation ignores recent promotion, external call is signed/idempotent',async()=>{
  mode='ok';requests=[];const f=await fixture()
  await db.mensagemDisparo.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,tipo:'PROMOCAO',canal:'WHATSAPP_LINK',telefoneDestino:'5511988887777',conteudo:'Old',waMeUrl:'https://wa.me/5511988887777',status:'ENVIADO',chaveIdempotencia:randomUUID(),enviadoEm:new Date('2026-10-16')}})
  const a=await emit(f)
  await Promise.all([service().process(f.ctx),service().process(f.ctx)])
  const messages=await db.mensagemDisparo.findMany({where:{salonId:f.salon.id,tipo:'CONFIRMACAO'}})
  expect(messages).toHaveLength(1);expect(messages[0].status).toBe('ENVIADO');expect(requests).toHaveLength(1)
  expect(requests[0].key).toBe(messages[0].chaveIdempotencia)
  expect(requests[0].signature).toBe('sha256='+createHmac('sha256','local-provider-test-secret').update(requests[0].body).digest('hex'))
  expect((await db.agendamento.findUniqueOrThrow({where:{id:a.id}})).status).toBe('agendado')
  await service().process(f.ctx);expect(requests).toHaveLength(1)
 })
 it.each(['500','timeout'] as const)('EC-WP6-02: HTTP %s leaves business committed, FALHOU and a valid manual URL',async failure=>{
  mode=failure;requests=[];const f=await fixture(),a=await emit(f)
  const result=await service(failure==='timeout'?25:500).process(f.ctx)
  expect(result.falhas).toBe(1)
  const message=await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id,tipo:'CONFIRMACAO'}})
  expect(message.status).toBe('FALHOU');expect(message.waMeUrl).toMatch(/^https:\/\/wa.me\/5511988887777\?text=/)
  expect(message.resultadoIncerto).toBe(failure==='timeout')
  expect((await db.agendamento.findUniqueOrThrow({where:{id:a.id}})).status).toBe('agendado')
  if(failure==='timeout'){expect(message.nextAttemptAt).toBeNull();await service().process(f.ctx);expect(requests).toHaveLength(1)}
 })
 it('retries a known provider failure with the same idempotency key after backoff',async()=>{
  mode='500';requests=[];const f=await fixture();await emit(f)
  expect((await service().process(f.ctx)).falhas).toBe(1)
  const first=await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id,tipo:'CONFIRMACAO'}})
  expect(first.nextAttemptAt?.getTime()).toBe(now.getTime()+60000)
  mode='ok';const retry=createCommunicationService(new HttpWebhookMessagingGateway({enabled:true,allowLoopback:true}),()=>new Date(now.getTime()+60000))
  expect((await retry.process(f.ctx)).enviados).toBe(1)
  const delivered=await db.mensagemDisparo.findUniqueOrThrow({where:{id:first.id}})
  expect(delivered.status).toBe('ENVIADO');expect(delivered.attempts).toBe(2)
  expect(requests.map(request=>request.key)).toEqual([first.chaveIdempotencia,first.chaveIdempotencia])
 })
 it('serializes simultaneous campaigns for one recipient so only one promotional message is delivered',async()=>{
  mode='ok';requests=[];const f=await fixture()
  await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado',dataHora:new Date('2026-08-01T10:00Z')}})
  const input={tipo:'PROMOCAO',nome:'Concorrente',conteudo:'Oferta local',clienteIds:[f.cliente.id]}
  const results=await Promise.allSettled([service().send(f.ctx,input,randomUUID()),service().send(f.ctx,input,randomUUID())])
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(2)
  const messages=await db.mensagemDisparo.findMany({where:{salonId:f.salon.id,tipo:'PROMOCAO'}})
  expect(messages.filter(message=>message.status==='ENVIADO')).toHaveLength(1)
  expect(messages.filter(message=>message.status==='BLOQUEADO_REGRA')).toHaveLength(1)
  expect(requests).toHaveLength(1)
 })
 it('E-12: crashed claim is recovered; old owner is fenced; event is kept',async()=>{
  mode='ok';const f=await fixture();await emit(f)
  const repo=new PrismaComunicacaoRepository(),claim=await repo.claimEvent(f.salon.id,'crashed-worker',now)
  expect(claim).not.toBeNull(); if(!claim)throw new Error('Expected event claim')
  await db.outboxConsumption.updateMany({where:{salonId:f.salon.id},data:{leaseUntil:new Date(now.getTime()-1)}})
  const recovered=await repo.claimEvent(f.salon.id,'replacement-worker',now); if(!recovered)throw new Error('Expected recovered claim')
  expect((await repo.planHook(f.salon.id,claim,now)).reason).toBe('LEASE_PERDIDO')
  await repo.planHook(f.salon.id,recovered,now)
  expect(await db.mensagemDisparo.count({where:{salonId:f.salon.id}})).toBe(1)
  // Simulates crash after planning commit, before any provider request.
  await service().process(f.ctx)
  expect((await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id}})).status).toBe('ENVIADO')
  expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
 })
 it('all four producer hooks are durable; reminder retries and distinct callers do not create duplicate occurrences',async()=>{
  mode='ok';const f=await fixture();await emit(f)
  await agenda.change(agendaActor(f.ctx),'reagendar',{agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'11:00'},randomUUID())
  const repo=new PrismaComunicacaoRepository()
  await Promise.all([repo.reminders(f.ctx,randomUUID(),now),repo.reminders({...f.ctx,userId:'second-manager'},randomUUID(),now)])
  expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id,aggregateId:f.agendamento.id,eventType:'agendamento.lembrete'}})).toBe(1)
  await service().process(f.ctx)
  const types=(await db.mensagemDisparo.findMany({where:{salonId:f.salon.id}})).map(m=>m.tipo)
  expect(types).toEqual(expect.arrayContaining(['CONFIRMACAO','LEMBRETE','ALTERACAO']))
  await financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix'},randomUUID())
  const completed=await db.domainEventOutbox.findFirstOrThrow({where:{salonId:f.salon.id,aggregateId:f.agendamento.id,eventType:'atendimento.concluido'}})
  await createCommunicationService(new HttpWebhookMessagingGateway({enabled:true,allowLoopback:true}),()=>completed.occurredAt).process(f.ctx)
  expect(await db.mensagemDisparo.count({where:{salonId:f.salon.id,tipo:'POS_ATENDIMENTO'}})).toBe(1)
 })
 it('old irrelevant notifications are suppressed with reason while old durable events remain',async()=>{
  const f=await fixture(),a=await emit(f)
  await db.agendamento.update({where:{id:a.id},data:{dataHora:new Date('2026-10-01T10:00Z')}})
  await service().process(f.ctx)
  expect(await db.mensagemDisparo.count({where:{salonId:f.salon.id}})).toBe(0)
  expect((await db.outboxConsumption.findFirstOrThrow({where:{salonId:f.salon.id}})).reason).toContain('HISTORICO')
  expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
 })
 it('campaigns and reactivation filter opt-out, cooldown and future bookings, protect tenant and replay without duplicate sending',async()=>{
  mode='ok';const f=await fixture(),other=await fixture()
  await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado',dataHora:new Date('2026-08-01T10:00Z')}})
  const input={tipo:'PROMOCAO',nome:'Test campaign',conteudo:'Olá, teste local',clienteIds:[f.cliente.id]},key=randomUUID()
  await service().send(f.ctx,input,key);await service().send(f.ctx,input,key)
  expect(await db.mensagemDisparo.count({where:{salonId:f.salon.id,tipo:'PROMOCAO',status:'ENVIADO'}})).toBe(1)
  const second=await service().send(f.ctx,input,randomUUID());expect(second.bloqueados).toBe(1)
  await db.cliente.update({where:{id:f.cliente.id},data:{optOutComunicacao:true}})
  const optedOut=await service().send(f.ctx,{...input,tipo:'REATIVACAO'},randomUUID());expect(optedOut.bloqueados).toBe(1)
  await expect(service().send(other.ctx,input,randomUUID())).rejects.toThrow('Cliente nao encontrado')
  const denied=await campaignApi(new Request('http://localhost/api/crm/campanhas',{method:'POST',headers:{'content-type':'application/json','x-salon-id':f.salon.id,'x-user-id':'professional','x-user-role':'profissional','x-profissional-id':f.profissional.id},body:JSON.stringify(input)}))
  expect(denied.status).toBe(403)
 })
 it('direct WhatsApp-link mode remains pending, never marked sent merely because a URL was generated',async()=>{
  const f=await fixture();await db.salon.update({where:{id:f.salon.id},data:{webhookUrl:null}})
  const result=await service().send(f.ctx,{tipo:'DIRETA',conteudo:'Teste manual',clienteId:f.cliente.id},randomUUID())
  expect(result.enviados).toBe(0)
  const message=await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id}})
  expect(message.status).toBe('PENDENTE');expect(message.enviadoEm).toBeNull();expect(message.waMeUrl).toContain('5511988887777')
 })
 it('stale sender cannot overwrite lease successor and external delivery is disabled by default',async()=>{
  const f=await fixture();await emit(f);const repo=new PrismaComunicacaoRepository(),claim=await repo.claimEvent(f.salon.id,'consumer',now);if(!claim)throw new Error('Expected claim');await repo.planHook(f.salon.id,claim,now)
  const message=await repo.claimMessage(f.salon.id,'sender-old',now); if(!message||message.skip)throw new Error('Expected claimed message')
  await db.mensagemDisparo.updateMany({where:{salonId:f.salon.id},data:{leaseOwner:'sender-new'}})
  expect(await repo.completeMessage(f.salon.id,message,{ok:true},now)).toBe(false)
  expect(await new HttpWebhookMessagingGateway().send({url,secret:null,key:'x',payload:{}})).toMatchObject({ok:false,error:'ENTREGA_EXTERNA_DESABILITADA'})
  expect(await new HttpWebhookMessagingGateway({enabled:true}).send({url:'https://127.0.0.1',secret:null,key:'x',payload:{}})).toMatchObject({ok:false,error:'WEBHOOK_DESTINO_PRIVADO_BLOQUEADO'})
 })
 it('CRM-A / H-02: planned confirmation becomes stale after appointment reschedule/cancellation and is blocked before webhook delivery',async()=>{
  mode='ok';requests=[];const f=await fixture()
  const created=await emit(f,'14:00')
  const repo=new PrismaComunicacaoRepository()

  // 1. Plan the confirmation hook while appointment is still at 14:00
  const claim1=await repo.claimEvent(f.salon.id,'planner',now)
  expect(claim1).not.toBeNull();if(!claim1)throw new Error('Expected creation event claim')
  const planned1=await repo.planHook(f.salon.id,claim1,now)
  expect(planned1.skipped).toBe(false)

  // Verify the confirmation message is PENDENTE in DB
  const confirmMsg=await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id,agendamentoId:created.id,tipo:'CONFIRMACAO'}})
  expect(confirmMsg.status).toBe('PENDENTE')

  // 2. Reschedule appointment to 16:00 BEFORE the confirmation message is claimed/sent
  await agenda.change(agendaActor(f.ctx),'reagendar',{agendamentoId:created.id,novaData:'2026-10-20',novaHora:'16:00'},randomUUID())

  // 3. Process communication queue: stale confirmation must transition to BLOQUEADO_REGRA (EVENTO_SUPERADO) and only the new ALTERACAO is sent
  await service().process(f.ctx)

  const updatedConfirm=await db.mensagemDisparo.findUniqueOrThrow({where:{id:confirmMsg.id}})
  expect(updatedConfirm.status).toBe('BLOQUEADO_REGRA')
  expect(updatedConfirm.motivoStatus).toBe('EVENTO_SUPERADO')
  expect(updatedConfirm.enviadoEm).toBeNull()

  const alteracaoMsg=await db.mensagemDisparo.findFirstOrThrow({where:{salonId:f.salon.id,agendamentoId:created.id,tipo:'ALTERACAO'}})
  expect(alteracaoMsg.status).toBe('ENVIADO')
  expect(requests).toHaveLength(1)
  expect(requests[0].key).toBe(alteracaoMsg.chaveIdempotencia)
 })
 it('AC-04.1: application orchestrates hook planning, message claim/revalidation, campaign preparation and reminder emission via pure ComunicacaoTx port without Prisma',async()=>{
  const upsertedHooks:PlannedMessage[]=[]
  const createdMessages:PlannedMessage[]=[]
  const blockedMessages:Array<{id:string;reason:string}>=[]
  const completedEvents:Array<{eventId:string;reason:string|null}>=[]
  const eligSnap:EligibilitySnapshot={
   customer:{id:'cli-1',salonId:'salon-1',nome:'Paula',telefone:'11988887777',ativo:true,optOutComunicacao:false},
   salon:{id:'salon-1',nome:'Studio A',slug:'studio-a',cicloRetornoPadraoDias:30,cooldownPromoDias:7,webhookUrl:'https://example.test/hook',webhookSecret:'sec'},
   appointments:[{dataHora:new Date('2026-09-01T10:00:00Z'),status:'finalizado'}],
   lastPromotionSentAt:null,
  }
  expect(evaluateEligibility(eligSnap,'REATIVACAO',now)).toBeNull()

  const fakeTx:ComunicacaoTx={
   heldEvent:async()=>true,
   bookingForHook:async()=>({
    id:'ag-1',
    salonId:'salon-1',
    clienteId:'cli-1',
    profissionalId:'prof-1',
    publicActorId:'public:1',
    status:'agendado',
    dataHora:new Date('2026-10-20T14:00:00Z'),
    cliente:eligSnap.customer,
    profissional:{salonId:'salon-1'},
    servico:{salonId:'salon-1',nome:'Corte'},
    salon:eligSnap.salon,
   }),
   deliveryAppointment:async()=>({
    id:'ag-1',
    clienteId:'cli-1',
    status:'agendado',
    dataHora:new Date('2026-10-20T16:00:00Z'),
    sourceEvent:{
     eventType:'agendamento.criado',
     payload:{dataHoraIso:'2026-10-20T14:00:00.000Z'},
     occurredAt:now,
    },
   }),
   eligibility:async()=>eligSnap,
   upsertHook:async v=>{upsertedHooks.push(v)},
   completeEvent:async(c,r)=>{completedEvents.push({eventId:c.eventId,reason:r});return true},
   nextDueMessageForUpdate:async()=>({
    id:'msg-1',
    salonId:'salon-1',
    status:'PENDENTE',
    enviadoEm:null,
    clienteId:'cli-1',
    createdAt:now,
    agendamentoId:'ag-1',
    campanhaId:null,
    tipo:'CONFIRMACAO',
    canal:'WEBHOOK',
    telefoneDestino:'5511988887777',
    conteudo:'Confirmado',
    waMeUrl:'https://wa.me/5511988887777',
    leaseOwner:null,
    leaseUntil:null,
    nextAttemptAt:now,
    attempts:0,
    resultadoIncerto:false,
    motivoStatus:null,
    erroDetalhe:null,
    chaveIdempotencia:'hook:comunicacao-v1:ev-1',
   }),
   lockCustomer:async()=>{},
   promotionInFlight:async()=>false,
   blockMessage:async(id,reason)=>{blockedMessages.push({id,reason})},
   useWhatsAppLink:async()=>{},
   acquireMessage:async()=>({} as any),
   finishMessage:async()=>true,
   salon:async()=>eligSnap.salon,
   customers:async()=>[eligSnap.customer],
   createCampaign:async()=>({id:'camp-1'}),
   createMessage:async v=>{createdMessages.push(v);return {id:'msg-created-1',...v,salonId:'salon-1',createdAt:now,enviadoEm:null,leaseOwner:null,leaseUntil:null,attempts:0,resultadoIncerto:false,erroDetalhe:null}},
   reminderCandidates:async()=>[{id:'ag-1',clienteId:'cli-1',profissionalId:'prof-1',dataHora:new Date('2026-10-20T10:00:00Z'),createdAt:now,latestSourceEventId:'ev-src-1'}],
   hasReminderOccurrence:async()=>false,
  }

  const planned=await planHookOnTx(fakeTx,'salon-1',{eventId:'ev-1',aggregateId:'ag-1',eventType:'agendamento.criado',payload:{dataHoraIso:'2026-10-20T14:00:00.000Z'},occurredAt:now,leaseOwner:'w-1'},now,{build:async()=>'https://app.test/reagendar'})
  expect(planned).toEqual({skipped:false,reason:null})
  expect(upsertedHooks[0].conteudo).toContain('https://app.test/reagendar')
  expect(completedEvents).toEqual([{eventId:'ev-1',reason:null}])

  // Claim revalidates stale source event and blocks with EVENTO_SUPERADO
  const claimed=await claimMessageOnTx(fakeTx,'w-1',now)
  expect(claimed).toEqual({skip:true})
  expect(blockedMessages).toEqual([{id:'msg-1',reason:'EVENTO_SUPERADO'}])

  const completion=buildMessageCompletion({id:'msg-1',attempts:2} as any,{ok:false,error:'HTTP_500'},now)
  expect(completion.nextAttemptAt?.getTime()).toBe(now.getTime()+120000)

  const factory={
   forSalon:()=>({
    execute:async<R>(_cmd:DurableCommand,codec:ReceiptCodec<R>,cb:OperationCallbacks<ComunicacaoTx,R>)=>{
     await cb.authorize(fakeTx)
     const out=await cb.mutate(fakeTx)
     return codec.decode(codec.encode(out.result))
    },
    run:async<R>(work:(tx:ComunicacaoTx)=>Promise<R>)=>work(fakeTx),
   }),
  }
  const ctx={salonId:'salon-1',userId:'u-1',role:'gestor' as const,profissionalId:null}
  const prep=await prepareCommunicationWithRunner(factory,ctx,{tipo:'PROMOCAO',nome:'Promo Outubro',conteudo:'Desconto',clienteIds:['cli-1']},'op-prep-1',now)
  expect(prep.campanhaId).toBe('camp-1')
  expect(prep.links).toHaveLength(1)

  const rem=await emitRemindersWithRunner(factory,ctx,'op-rem-1',now)
  expect(rem.emitidos).toBe(1)
 })
})
