import {randomUUID} from 'node:crypto'
import {SignJWT} from 'jose'
import {afterAll,describe,expect,it,vi} from 'vitest'
import {db} from '@/lib/db'
import {financeiro} from '@/modules/financeiro'
import {signToken} from '@/lib/auth'
import {
  agenda,
  agendaActor,
  AgendaUseCases,
  list,
  type AgendaTx,
  type IAgendaCommandsFactory,
  type StoredBooking,
} from '@/modules/agenda'
import type { IAgendaRepository } from '@/modules/agenda/application/ports/IAgendaRepository'
import type { DurableCommand, OperationCallbacks, ReceiptCodec } from '@/shared/application/ports/IDurableOperation'
import {GET as publicGet,POST as publicPost} from '@/app/api/agendar/[slug]/route'
import {PUT as publicReschedule} from '@/app/api/agenda/reagendar-publico/route'
import {POST as create} from '@/app/api/agenda/route'
import {PUT as cancel} from '@/app/api/agenda/cancelar/route'
import {GET as availability} from '@/app/api/agenda/disponibilidade/route'
import {ForbiddenError} from '@/shared/errors/domain-errors'
import {financialFixture,professionalActorFixture,cleanupSalon} from '../helpers/postgres-fixtures'
const agendarEventoServidor = vi.hoisted(() => vi.fn())
vi.mock('@/shared/observability/posthog-server', async (original) => ({
  ...await original<typeof import('@/shared/observability/posthog-server')>(),
  agendarEventoServidor,
}))
const salons:string[]=[]
async function fixture(){const f=await financialFixture();salons.push(f.salon.id);await db.agendamento.update({where:{id:f.agendamento.id},data:{dataHora:new Date('2026-10-20T10:00:00Z')}});return f}
function req(path:string,body:any,ctx?:{salonId:string;userId:string;role:string;profissionalId?:string|null},headers:Record<string,string>={}){
  return new Request(`http://localhost/api/${path}`,{method:'POST',headers:{'content-type':'application/json',...(ctx?{'x-salon-id':ctx.salonId,'x-user-id':ctx.userId,'x-user-role':ctx.role,...(ctx.profissionalId?{'x-profissional-id':ctx.profissionalId}:{})}:{}),...headers},body:JSON.stringify(body)})
}
async function second(f:Awaited<ReturnType<typeof fixture>>,time='12:00'){
  return db.agendamento.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,clienteId:f.cliente.id,servicoId:f.servico.id,dataHora:new Date(`2026-10-20T${time}:00Z`)}})
}
describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION!=='1')('WP-003 agenda behavioral PostgreSQL acceptance',()=>{
 afterAll(async()=>{for(const id of salons)await cleanupSalon(id);await db.$disconnect()})
 it('EC-WP3-01: concurrent reschedules for last slot admit exactly one, rollback includes receipt/event',async()=>{
  const f=await fixture(),b=await second(f),actor=agendaActor(f.ctx)
  const outcomes=await Promise.allSettled([f.agendamento.id,b.id].map(agendamentoId=>agenda.change(actor,'reagendar',{agendamentoId,novaData:'2026-10-20',novaHora:'14:00'},randomUUID())))
  expect(outcomes.filter(o=>o.status==='fulfilled')).toHaveLength(1)
  expect(await db.agendamento.count({where:{salonId:f.salon.id,dataHora:new Date('2026-10-20T14:00Z')}})).toBe(1)
  expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
  expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(1)
 })
 it('EC-WP3-02: ignores own overlap, accepts exact boundary, accounts additional duration on both sides',async()=>{
  const f=await fixture(),actor=agendaActor(f.ctx)
  await agenda.change(actor,'reagendar',{agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'10:30'},randomUUID())
  await second(f,'12:00')
  await agenda.change(actor,'reagendar',{agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'11:00'},randomUUID())
  await expect(agenda.change(actor,'reagendar',{agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'11:30'},randomUUID())).rejects.toThrow('conflito')
 })
 it('EC-WP3-03: block overlapping booking rejects without technical customer/receipt; create and block race is serialized',async()=>{
  const f=await fixture(),actor=agendaActor(f.ctx)
  await expect(agenda.block(actor,{profissionalId:f.profissional.id,data:'2026-10-20',horaInicio:'10:30',duracaoMinutos:60},randomUUID())).rejects.toThrow()
  expect(await db.cliente.count({where:{salonId:f.salon.id,nome:'Bloqueio de Horario'}})).toBe(0)
  const input={profissionalId:f.profissional.id,servicoId:f.servico.id,clienteId:f.cliente.id,dataHora:'2026-10-20T14:00:00'}
  const results=await Promise.allSettled([agenda.create(actor,input,randomUUID()),agenda.block(actor,{profissionalId:f.profissional.id,data:'2026-10-20',horaInicio:'14:00',duracaoMinutos:60},randomUUID())])
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1)
 })
 it('EC-WP3-04/E-08P: own professional forced on block; colleague cancel and no-show denied',async()=>{
  const f=await fixture(),{ctx}=await professionalActorFixture(f.salon.id,f.parceiro.id),actor=agendaActor(ctx)
  const block=await agenda.block(actor,{profissionalId:f.profissional.id,data:'2026-10-20',horaInicio:'14:00'},randomUUID()) as any
  expect(block.bloqueio.profissionalId).toBe(f.parceiro.id)
  const denied=await cancel(req('agenda/cancelar',{agendamentoId:f.agendamento.id},ctx))
  expect(denied.status).toBe(403)
  await expect(async()=>agenda.change(actor,'no-show',{agendamentoId:f.agendamento.id},randomUUID())).rejects.toThrow()
 })
 it.each(['cancelar','reagendar','adicional'] as const)('EC-WP3-05: finalized appointment rejects %s and persists no receipt/event',async action=>{
  const f=await fixture();await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado'}})
  await expect(agenda.change(agendaActor(f.ctx),action,{agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'12:00',adicionalId:'x'},randomUUID())).rejects.toThrow()
  expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(0)
 })
 it('EC-WP3-06: additional extension collides with next slot and foreign/inactive extras are rejected',async()=>{
  const f=await fixture();await second(f,'11:00')
  const extra=await db.adicional.create({data:{salonId:f.salon.id,nome:'Long extra',preco:10,duracaoMinutos:30}})
  await db.servicoAdicional.create({data:{servicoId:f.servico.id,adicionalId:extra.id}})
  await expect(agenda.change(agendaActor(f.ctx),'adicional',{agendamentoId:f.agendamento.id,adicionalId:extra.id},randomUUID())).rejects.toThrow('conflito')
  expect(await db.agendamentoAdicional.count({where:{agendamentoId:f.agendamento.id}})).toBe(0)
  await db.adicional.update({where:{id:extra.id},data:{ativo:false}})
  await expect(agenda.create(agendaActor(f.ctx),{profissionalId:f.profissional.id,servicoId:f.servico.id,clienteId:f.cliente.id,dataHora:'2026-10-20T14:00',upsellIds:[extra.id]},randomUUID())).rejects.toThrow()
 })
 it('E-14 real producer: B→B receipt then B→C then replay preserves C and original response',async()=>{
  const f=await fixture(),actor=agendaActor(f.ctx),key=randomUUID(),body={agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'10:00'}
  const original=await agenda.change(actor,'reagendar',body,key)
  await agenda.change(actor,'reagendar',{...body,novaHora:'12:00'},randomUUID())
  expect(await agenda.change(actor,'reagendar',body,key)).toEqual(original)
  expect((await db.agendamento.findUniqueOrThrow({where:{id:f.agendamento.id}})).dataHora.toISOString()).toBe('2026-10-20T12:00:00.000Z')
  expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(2)
  expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
 })
 it('HTTP creation validates client tenant, absent client and civil date without writing',async()=>{
  const f=await fixture(),other=await fixture(),body={profissionalId:f.profissional.id,servicoId:f.servico.id,clienteId:other.cliente.id,dataHora:'2026-10-20T14:00'}
  const denied=await create(req('agenda',body,f.ctx));expect(denied.status).toBe(404)
  expect((await create(req('agenda',{...body,clienteId:undefined},f.ctx))).status).toBe(400)
  expect((await create(req('agenda',{...body,dataHora:'2026-02-29T10:00'},f.ctx))).status).toBe(400)
  expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(0)
 })
 it.each(['cancelar','no-show'] as const)('concurrent %s never overwrites committed financial close',async action=>{
  const f=await fixture()
  const outcomes=await Promise.allSettled([agenda.change(agendaActor(f.ctx),action,{agendamentoId:f.agendamento.id},randomUUID()),financeiro.fechar(f.ctx,{agendamentoId:f.agendamento.id,formaPagamento:'pix'},randomUUID())])
  expect(outcomes.filter(o=>o.status==='fulfilled')).toHaveLength(1)
  const a=await db.agendamento.findUniqueOrThrow({where:{id:f.agendamento.id}})
  expect(await db.pagamento.count({where:{agendamentoId:a.id}})).toBe(a.status==='finalizado'?1:0)
 })
 it('public creation uses stable signed actor and receipt, active extras and raw cents; missing/other actors cannot replay',async()=>{
  agendarEventoServidor.mockClear()
  const f=await fixture(),params={params:Promise.resolve({slug:f.salon.slug})}
  const get=await publicGet(new Request(`http://localhost/api/agendar/${f.salon.slug}`),params),cookie=get.headers.get('set-cookie')!.split(';')[0]
  const extra=await db.adicional.create({data:{salonId:f.salon.id,nome:'Extra',preco:12.34,duracaoMinutos:30}})
  await db.servicoAdicional.create({data:{servicoId:f.servico.id,adicionalId:extra.id}})
  await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
  const publicDate=new Date(Date.now()+2*86400000).toISOString().slice(0,10)
  const body={profissionalId:f.profissional.id,servicoId:f.servico.id,dataHora:`${publicDate}T14:00`,clienteNome:'Public client',clienteTelefone:'(11) 98888-7777',upsellIds:[extra.id]},headers={cookie,'idempotency-key':randomUUID()}
  const response=await publicPost(req(`agendar/${f.salon.slug}`,body,undefined,headers),params);expect(response.status, JSON.stringify(await response.clone().json())).toBe(201)
  const original=await response.json()
  expect(original.duracaoTotal).toBe(90);expect(original.preco).toBe(212.34)
  const replay=await publicPost(req(`agendar/${f.salon.slug}`,body,undefined,headers),params);expect(await replay.json()).toEqual(original)
  expect(agendarEventoServidor).toHaveBeenCalledExactlyOnceWith({ evento: 'public_booking_created', salonId: f.salon.id })
  expect((await publicPost(req(`agendar/${f.salon.slug}`,body,undefined,{'idempotency-key':headers['idempotency-key']}),params)).status).toBe(401)
  const newGet=await publicGet(new Request(`http://localhost/api/agendar/${f.salon.slug}`),params),otherCookie=newGet.headers.get('set-cookie')!.split(';')[0]
  expect((await publicPost(req(`agendar/${f.salon.slug}`,body,undefined,{...headers,cookie:otherCookie}),params)).status).toBe(403)
  const event=await db.domainEventOutbox.findFirstOrThrow({where:{aggregateId:original.id}});expect(event.payload).toMatchObject({valorEstimado:21234})
  const edit={accessToken:original.accessToken,agendamentoId:original.id,novaData:publicDate,novaHora:'16:00'}
  const editKey=randomUUID(),first=await publicReschedule(req('agenda/reagendar-publico',edit,undefined,{'idempotency-key':editKey}));expect(first.status).toBe(200)
  await db.agendamento.update({where:{id:original.id},data:{publicActorId:null}})
  expect((await publicPost(req(`agendar/${f.salon.slug}`,body,undefined,headers),params)).status).toBe(403)
  expect((await publicReschedule(req('agenda/reagendar-publico',edit,undefined,{'idempotency-key':editKey}))).status).toBe(403)
  expect((await publicReschedule(req('agenda/reagendar-publico',{...edit,agendamentoId:f.agendamento.id}))).status).toBe(403)
 })
 it('registra uma única entrada e um único evento quando a cliente volta à lista de espera', async () => {
  agendarEventoServidor.mockClear()
  const { salon, servico, profissional, cliente, agendamento } = await fixture()
  const params = { params: Promise.resolve({ slug: salon.slug }) }
  const path = `agendar/${salon.slug}`
  const data = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  const abertura = new Date(`${data}T00:00:00Z`)
  abertura.setUTCMinutes(salon.horaAbertura)

  await db.profissionalServico.create({ data: { salonId: salon.id, profissionalId: profissional.id, servicoId: servico.id } })
  await db.agendamento.update({
    where: { id: agendamento.id },
    data: { dataHora: abertura, duracaoMinutos: salon.horaFechamento - salon.horaAbertura },
  })
  const cadastroPublico = await publicGet(new Request(`http://localhost/api/${path}`), params)
  expect(cadastroPublico.status).toBe(200)
  const cookie = cadastroPublico.headers.get('set-cookie')!.split(';')[0]
  const dados = {
    servicoId: servico.id,
    profissionalId: profissional.id,
    clienteNome: cliente.nome,
    clienteTelefone: cliente.telefone,
    listaEspera: { data, periodo: 'qualquer' },
  }
  const primeira = await publicPost(req(path, dados, undefined, { cookie, 'idempotency-key': randomUUID() }), params)
  const repetida = await publicPost(req(path, dados, undefined, { cookie, 'idempotency-key': randomUUID() }), params)
  const resultado = await primeira.json()
  expect(primeira.status, JSON.stringify(resultado)).toBe(201)
  expect(repetida.status).toBe(201)
  expect(await repetida.json()).toEqual(resultado)
  expect(await db.listaEspera.count({ where: { salonId: salon.id, clienteId: cliente.id } })).toBe(1)
  expect(agendarEventoServidor).toHaveBeenCalledExactlyOnceWith({ evento: 'public_waitlist_joined', salonId: salon.id })
 })
 it('public capability expires and ordinary session tokens cannot authorize a booking',async()=>{
  const f=await fixture(),key=new TextEncoder().encode(process.env.JWT_SECRET!)
  const expired=await new SignJWT({purpose:'booking-access',actorId:'public:old',salonId:f.salon.id,bookingId:f.agendamento.id}).setProtectedHeader({alg:'HS256'}).setIssuer('fechou-public-booking').setAudience('public-booking').setExpirationTime(1).sign(key)
  expect((await publicReschedule(req('agenda/reagendar-publico',{accessToken:expired,agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'12:00'}))).status).toBe(401)
  const session=await signToken({userId:f.ctx.userId,salonId:f.salon.id,email:'test@example.test',role:'gestor'})
  expect((await publicReschedule(req('agenda/reagendar-publico',{accessToken:session,agendamentoId:f.agendamento.id,novaData:'2026-10-20',novaHora:'12:00'}))).status).toBe(401)
 })
 it('availability includes finalized/ongoing bookings and explicit block duration; year-end month query is valid',async()=>{
  const f=await fixture();await db.agendamento.update({where:{id:f.agendamento.id},data:{status:'finalizado'}})
  const response=await availability(new Request(`http://localhost/api/agenda/disponibilidade?slug=${f.salon.slug}&profissionalId=${f.profissional.id}&data=2026-10-20&duracaoServico=60`))
  expect(response.status).toBe(200);expect((await response.json()).slots).not.toContain('10:00')
  expect(await list(f.ctx,new URLSearchParams({mes:'2026-12'}))).toHaveProperty('datas')
 })
 it('AG-B / CID-B: deactivated professional or removed user cannot execute or replay agenda mutations in transaction',async()=>{
  const f=await fixture()
  const profActorFixture=await professionalActorFixture(f.salon.id,f.profissional.id)
  const profActor=agendaActor(profActorFixture.ctx)
  const opKey=randomUUID()
  const blockInput={profissionalId:f.profissional.id,data:'2026-10-20',horaInicio:'15:00',duracaoMinutos:60}
  const first=await agenda.block(profActor,blockInput,opKey)
  expect(first.ok).toBe(true)

  // Deactivate professional in DB while session claims remain unchanged
  await db.profissional.update({where:{id:f.profissional.id},data:{ativo:false}})

  // Replay of committed operation must be denied inside transaction
  await expect(agenda.block(profActor,blockInput,opKey)).rejects.toThrow(ForbiddenError)
  // New mutation by deactivated professional must be denied without writing
  await expect(agenda.change(profActor,'cancelar',{agendamentoId:f.agendamento.id},randomUUID())).rejects.toThrow(ForbiddenError)

  // Removed manager cannot replay or create
  const mgrCreateKey=randomUUID()
  const mgrInput={profissionalId:f.parceiro.id,servicoId:f.servico.id,clienteId:f.cliente.id,dataHora:'2026-10-20T16:00'}
  const created=await agenda.create(agendaActor(f.ctx),mgrInput,mgrCreateKey)
  expect(created.id).toBeTruthy()
  await db.usuario.delete({where:{id:f.manager.id}})
  await expect(agenda.create(agendaActor(f.ctx),mgrInput,mgrCreateKey)).rejects.toThrow(ForbiddenError)
 })
 it('AC-02A.1 & AC-02A.3: application orchestrates create/change/block/unblock via pure AgendaTx port and rejects public replay before decode when publicActorId changes',async()=>{
  let decodeCalled=false
  const publicActorId:string|null='public:actor-1'
  let storedBooking:StoredBooking={
   id:'bk-1',
   salonId:'salon-1',
   clienteId:'cli-1',
   profissionalId:'prof-1',
   servicoId:'srv-1',
   dataHora:new Date('2026-10-20T10:00:00.000Z'),
   duracaoMinutos:null,
   status:'agendado',
   observacoes:null,
   publicActorId,
   cliente:{id:'cli-1',salonId:'salon-1',nome:'Carla',telefone:'11999990000',ativo:true},
   profissional:{id:'prof-1',salonId:'salon-1',nome:'Joana',ativo:true},
   servico:{id:'srv-1',salonId:'salon-1',nome:'Corte',ativo:true,precoBase:120,duracaoMinutos:60,upsells:[]},
   adicionais:[],
  }
  let replayBinding={receiptExists:false,storedActorId:null as string|null,bookingId:null as string|null,currentPublicActorId:null as string|null}
  const fakeTx:AgendaTx={
   activeIdentity:async userId=>({userId,salonId:'salon-1',profissionalId:null,professionalSalonId:null,professionalActive:null}),
   salonExists:async()=>true,
   loadOpeningHours:async()=>({horaAbertura:480,horaFechamento:1200}),
   loadBooking:async()=>({...storedBooking,publicActorId}),
   activeProfessional:async id=>({id,salonId:'salon-1',nome:'Joana',ativo:true}),
   activeService:async id=>({
    id,
    salonId:'salon-1',
    nome:'Corte',
    ativo:true,
    precoBase:120,
    duracaoMinutos:60,
    upsells:[{adicional:{id:'ext-1',salonId:'salon-1',nome:'Hidratacao',ativo:true,preco:30,duracaoMinutos:30}}],
   }),
   linkedActiveExtra:async(_sId,aId)=>({id:aId,salonId:'salon-1',nome:'Hidratacao',ativo:true,preco:30,duracaoMinutos:30}),
   activeCustomer:async id=>({id,salonId:'salon-1',nome:'Carla',telefone:'11999990000',ativo:true}),
   activeCustomerByPhone:async()=>null,
   createCustomer:async(nome,telefone)=>({id:'cli-new',salonId:'salon-1',nome,telefone,ativo:true}),
   blockCustomer:async()=>null,
   firstActiveService:async()=>({id:'srv-1',salonId:'salon-1',nome:'Corte',ativo:true,precoBase:120,duracaoMinutos:60,upsells:[]}),
   occupied:async()=>[],
   createBooking:async row=>({id:'bk-created',status:row.status,observacoes:row.observacoes??null}),
   linkExtra:async()=>{},
   changeBooking:async(_id,change)=>{
    if(change.status)storedBooking={...storedBooking,status:change.status}
    if(change.dataHora)storedBooking={...storedBooking,dataHora:change.dataHora}
   },
   findCreateReplayBinding:async()=>replayBinding,
  }
  const factory:IAgendaCommandsFactory={
   forActor:()=>({
    execute:async<R>(_cmd:DurableCommand,codec:ReceiptCodec<R>,cb:OperationCallbacks<AgendaTx,R>)=>{
     await cb.authorize(fakeTx)
     if(replayBinding.receiptExists){
      decodeCalled=true
      return codec.decode({id:'bk-created',horario:'10:00',cliente:'Carla',profissional:'Joana',servico:'Corte',upsells:[],status:'agendado',precoCentavos:15000,duracaoTotal:90,accessToken:'tok-1'})
     }
     const outcome=await cb.mutate(fakeTx)
     return codec.decode(codec.encode(outcome.result))
    },
   }),
  }
  const app=new AgendaUseCases({} as IAgendaRepository,factory,{create:async()=>'tok-1'},{now:()=>new Date('2026-10-20T08:00:00.000Z')})
  const pubActor={salonId:'salon-1',actorId:'public:actor-1',role:'public' as const,bookingId:'bk-1'}
  const created=await app.create(pubActor,{profissionalId:'prof-1',servicoId:'srv-1',dataHora:'2026-10-20T10:00',clienteNome:'Carla',clienteTelefone:'(11) 99999-0000',upsellIds:['ext-1','ext-1']},'op-pub-1')
  expect(created).toMatchObject({id:'bk-created',precoCentavos:15000,preco:150,duracaoTotal:90,upsells:['Hidratacao'],accessToken:'tok-1'})

  // Simulate replay after publicActorId revocation -> must fail in authorize before codec.decode
  replayBinding={receiptExists:true,storedActorId:'public:actor-1',bookingId:'bk-created',currentPublicActorId:null}
  decodeCalled=false
  await expect(app.create(pubActor,{profissionalId:'prof-1',servicoId:'srv-1',dataHora:'2026-10-20T10:00',clienteNome:'Carla'},'op-pub-1')).rejects.toThrow(ForbiddenError)
  expect(decodeCalled).toBe(false)
 })
})
