import {createHmac} from 'node:crypto'
import {expect,it} from 'vitest'
import { verificarAssinaturaWhatsapp, transicaoStatus } from '@/modules/comunicacao/application/use-cases/WhatsAppStatusV3'
const secret='secret-with-at-least-32-characters-long',now=new Date('2026-10-30T12:00:00Z'),timestamp='1793361600',body='{"salonId":"s","idempotencyKey":"k"}'
const signature='sha256='+createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex')
it('autentica timestamp e corpo e rejeita alterações ou janela expirada',()=>{
 expect(verificarAssinaturaWhatsapp({body,timestamp,signature,secret,now})).toBe(true)
 expect(verificarAssinaturaWhatsapp({body:body+' ',timestamp,signature,secret,now})).toBe(false)
 expect(verificarAssinaturaWhatsapp({body,timestamp:String(Number(timestamp)+1),signature,secret,now})).toBe(false)
 expect(verificarAssinaturaWhatsapp({body,timestamp,signature,secret,now:new Date(now.getTime()+301000)})).toBe(false)
})
it('status não regride e falha tardia não substitui entrega lida',()=>{
 expect(transicaoStatus('ENVIADO','ENTREGUE')).toBe('ENTREGUE')
 expect(transicaoStatus('LIDO','ENVIADO')).toBe('LIDO')
 expect(transicaoStatus('LIDO','FALHOU')).toBe('LIDO')
 expect(transicaoStatus('FALHOU','ENVIADO')).toBe('ENVIADO')
})
it('eco mantém pausa maior já existente e rejeita instante futuro',async()=>{
 const {pausaPorEco}=await import('@/modules/comunicacao/application/use-cases/WhatsAppStatusV3')
 expect(pausaPorEco(new Date('2026-10-30T11:00Z'),new Date('2026-10-31T05:00Z'),now).toISOString()).toBe('2026-10-31T05:00:00.000Z')
 expect(()=>pausaPorEco(new Date('2026-10-30T12:01Z'),null,now)).toThrow()
})
it('callback assinado é idempotente, não regride status e contabiliza uma vez',async()=>{
 const {vi}=await import('vitest');vi.resetModules();vi.stubEnv('FECHOU_WEBHOOK_SECRET_TESTE',secret)
 const eventos=new Map<string,string>(),messages={id:'m',status:'PENDENTE',canal:'WEBHOOK',categoriaMeta:'utility',provedorMensagemId:null as string|null,usoContabilizadoEm:null as Date|null,enviadoEm:null as Date|null},uso=vi.fn(),append=vi.fn()
 const integration={status:'ATIVA',segredoWebhookRef:'FECHOU_WEBHOOK_SECRET_TESTE'}
 const tx={integracaoSalao:{findUnique:async()=>integration},eventoWhatsapp:{findUnique:async({where}:any)=>eventos.has(where.salonId_chaveIdempotencia.chaveIdempotencia)?{hashCorpo:eventos.get(where.salonId_chaveIdempotencia.chaveIdempotencia)}:null,create:async({data}:any)=>{eventos.set(data.chaveIdempotencia,data.hashCorpo)}},mensagemDisparo:{findFirst:async()=>({...messages}),update:async({data}:any)=>Object.assign(messages,data),updateMany:async({data}:any)=>{if(messages.usoContabilizadoEm)return {count:0};Object.assign(messages,data);return{count:1}}},salon:{findUniqueOrThrow:async()=>({timeZone:'UTC'})},usoMensagemMensal:{upsert:uso}}
 vi.doMock('@/lib/db',()=>({db:{integracaoSalao:tx.integracaoSalao}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}));vi.doMock('@/shared/events/transactional-outbox',()=>({appendEvents:append}))
 try{const {receberWhatsapp}=await import('@/modules/comunicacao/infrastructure/PrismaWhatsAppCallbacks');const make=(id:string,status:string)=>JSON.stringify({salonId:'s',idempotencyKey:id,ocorridoEm:'2026-10-30T11:59:00Z',mensagemId:'m',status});const send=async(b:string)=>receberWhatsapp('status',b,timestamp,'sha256='+createHmac('sha256',secret).update(timestamp+'.'+b).digest('hex'),now);const first=make('x','LIDO');expect(await send(first)).toMatchObject({replay:false});expect(await send(first)).toMatchObject({replay:true});expect(await send(make('y','ENVIADO'))).toMatchObject({replay:false});expect(messages.status).toBe('LIDO');expect(uso).toHaveBeenCalledOnce();expect(append).toHaveBeenCalledOnce();await expect(send(make('x','ENVIADO'))).rejects.toMatchObject({statusCode:409})}finally{for(const name of ['@/lib/db','@/shared/serializable-retry/with-serializable-tx','@/shared/events/transactional-outbox'])vi.doUnmock(name);vi.unstubAllEnvs();vi.resetModules()}
})
it('entrada autenticada não retrocede instante e eco pausa por 12 horas',async()=>{
 const {vi}=await import('vitest');vi.resetModules();vi.stubEnv('FECHOU_WEBHOOK_SECRET_TESTE',secret)
 let conversation:{ultimaEntradaClienteEm:Date|null;pausadaAte:Date|null;motivoPausa:string|null}|null=null;const events=new Set<string>(),integration={status:'ATIVA',segredoWebhookRef:'FECHOU_WEBHOOK_SECRET_TESTE'}
 const tx={integracaoSalao:{findUnique:async()=>integration},eventoWhatsapp:{findUnique:async({where}:any)=>events.has(where.salonId_chaveIdempotencia.chaveIdempotencia)?{hashCorpo:'different'}:null,create:async({data}:any)=>events.add(data.chaveIdempotencia)},conversaRobo:{findUnique:async()=>conversation,upsert:async({create,update}:any)=>{conversation=conversation?{...conversation,...update}:{ultimaEntradaClienteEm:null,pausadaAte:null,motivoPausa:null,...create}}}}
 vi.doMock('@/lib/db',()=>({db:{integracaoSalao:tx.integracaoSalao}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}))
 try{const {receberWhatsapp}=await import('@/modules/comunicacao/infrastructure/PrismaWhatsAppCallbacks');const send=async(tipo:'entrada'|'eco',id:string,ocorridoEm:string)=>{const b=JSON.stringify({salonId:'s',idempotencyKey:id,ocorridoEm,telefoneConversa:'11999999999'});return receberWhatsapp(tipo,b,timestamp,'sha256='+createHmac('sha256',secret).update(timestamp+'.'+b).digest('hex'),now)};await send('entrada','a','2026-10-30T11:00:00Z');await send('entrada','b','2026-10-30T10:00:00Z');await send('eco','c','2026-10-30T11:30:00Z');expect(conversation).toMatchObject({ultimaEntradaClienteEm:new Date('2026-10-30T11:00Z'),pausadaAte:new Date('2026-10-30T23:30Z'),motivoPausa:'eco_gestora'})}finally{vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx');vi.unstubAllEnvs();vi.resetModules()}
})
