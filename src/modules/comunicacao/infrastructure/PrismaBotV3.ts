import {createHash,timingSafeEqual} from 'node:crypto'
import {db} from '@/lib/db'
import {brazilPhone} from '@/modules/clientes'
import {ForbiddenError,NotFoundError,UnauthorizedError,ValidationError} from '@/shared/errors/domain-errors'
import {verificarAssinaturaWhatsapp} from '../application/use-cases/WhatsAppStatusV3'
export async function autenticarBot(req:Request,now=new Date()){
 const body=req.method==='GET'?(req.headers.get('x-fechou-payload')??await req.text()):await req.text()
 if(Buffer.byteLength(body)>16384)throw new UnauthorizedError()
 let input:Record<string,unknown>;try{const value=JSON.parse(body);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();input=value}catch{throw new UnauthorizedError()}
 if(typeof input.salonId!=='string'||!input.salonId||input.salonId.length>200)throw new UnauthorizedError()
 const key=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]??''
 if(!key||key.length>512)throw new ForbiddenError()
 const hash=createHash('sha256').update(key).digest('hex')
 const integracao=await db.integracaoSalao.findUnique({where:{salonId_tipo:{salonId:input.salonId,tipo:'WHATSAPP'}},include:{salon:{select:{slug:true}}}})
 const expected=integracao?.chaveRoboHash??''
 if(integracao?.status!=='ATIVA'||!/^\w{64}$/.test(expected)||!timingSafeEqual(Buffer.from(hash),Buffer.from(expected)))throw new ForbiddenError()
 const ref=integracao.segredoWebhookRef??'',secret=/^FECHOU_WEBHOOK_SECRET_[A-Z0-9_]{1,100}$/.test(ref)?process.env[ref]:undefined
 if(!secret||!verificarAssinaturaWhatsapp({body,timestamp:req.headers.get('x-fechou-timestamp')??'',signature:req.headers.get('x-fechou-signature')??'',secret,now}))throw new UnauthorizedError()
 const telefone=input.telefoneConversa===undefined?null:typeof input.telefoneConversa==='string'?brazilPhone(input.telefoneConversa):null
 if(input.telefoneConversa!==undefined&&!telefone)throw new ValidationError('Telefone da conversa inválido')
 return {salonId:input.salonId,slug:integracao.salon.slug,telefone,keyHash:hash,input}
}

import {z} from 'zod'
import {agenda,disponibilidadePublicaV3,resumoReservaBot} from '@/modules/agenda'
import {vitrinePublica} from '@/modules/catalogo'
import {withSerializableTx} from '@/shared/serializable-retry/with-serializable-tx'
import {appendEvents} from '@/shared/events/transactional-outbox'
import type {DomainEventDraft} from '@/shared/application/ports/IDurableOperation'
import {ConflictError} from '@/shared/errors/domain-errors'
const common={salonId:z.string().min(1).max(200),telefoneConversa:z.string().min(10).max(30).optional()}
const opId=z.string().regex(/^[A-Za-z0-9:_-]{1,200}$/)
const schemas={
 servicos:z.object({...common,telefoneConversa:z.string().min(10).max(30)}).strict(),
 horarios:z.object({...common,telefoneConversa:z.string().min(10).max(30),servicoId:z.string().min(1),profissionalId:z.string().min(1).optional(),data:z.string(),adicionais:z.array(z.string().min(1)).max(20).default([])}).strict(),
 criar:z.object({...common,telefoneConversa:z.string().min(10).max(30),idempotencyKey:opId,clienteNome:z.string().trim().min(1).max(100),profissionalId:z.string().min(1),servicoId:z.string().min(1),dataHora:z.string(),adicionais:z.array(z.string().min(1)).max(20).default([])}).strict(),
 ler:z.object({...common,telefoneConversa:z.string().min(10).max(30),agendamentoId:z.string().min(1)}).strict(),
 consultarConversa:z.object({...common,telefoneConversa:z.string().min(10).max(30)}).strict(),
 alterar:z.object({...common,telefoneConversa:z.string().min(10).max(30),agendamentoId:z.string().min(1),idempotencyKey:opId,novaDataHora:z.string()}).strict(),
 cancelar:z.object({...common,telefoneConversa:z.string().min(10).max(30),agendamentoId:z.string().min(1),idempotencyKey:opId}).strict(),
 pausa:z.object({...common,telefoneConversa:z.string().min(10).max(30),acao:z.enum(['pausar','retomar']),idempotencyKey:opId,motivo:z.enum(['pediu_pessoa','reclamacao','fora_escopo']).optional()}).strict(),
}
function parse<T extends z.ZodType>(schema:T,input:unknown):z.infer<T>{const r=schema.safeParse(input);if(!r.success)throw new ValidationError('Dados do robô inválidos');return r.data}
function actor(auth:Awaited<ReturnType<typeof autenticarBot>>){
 if(!auth.telefone)throw new ValidationError('Telefone da conversa obrigatório')
 return {role:'bot' as const,salonId:auth.salonId,telefoneConversa:auth.telefone,botKeyHash:auth.keyHash,actorId:`bot:${createHash('sha256').update(auth.salonId+':'+auth.telefone).digest('hex')}`}
}
async function verificarPausa(auth:Awaited<ReturnType<typeof autenticarBot>>){if(!auth.telefone)throw new ValidationError('Telefone da conversa obrigatório');const c=await db.conversaRobo.findUnique({where:{salonId_telefone:{salonId:auth.salonId,telefone:auth.telefone}},select:{pausadaAte:true}});if(c?.pausadaAte&&c.pausadaAte>new Date())throw new ConflictError('Conversa pausada','ROBO_PAUSADO')}
export async function servicosBot(req:Request){const auth=await autenticarBot(req);parse(schemas.servicos,auth.input);await verificarPausa(auth);const d=await vitrinePublica(auth.slug);return {servicos:d.servicos.map(s=>({id:s.id,nome:s.nome,preco:s.preco,duracaoMin:s.duracaoMin}))}}
export async function horariosBot(req:Request){const auth=await autenticarBot(req),d=parse(schemas.horarios,auth.input),q=new URL(req.url).searchParams
 if(q.get('servicoId')!==d.servicoId||q.get('data')!==d.data||(q.get('profissionalId')??undefined)!==d.profissionalId)throw new ForbiddenError('Consulta divergente da assinatura')
 await verificarPausa(auth)
 const args=new URLSearchParams({slug:auth.slug,servicoId:d.servicoId,data:d.data,adicionais:d.adicionais.join(',')});if(d.profissionalId)args.set('profissionalId',d.profissionalId)
 return disponibilidadePublicaV3(args)
}
export async function criarReservaBot(req:Request){const auth=await autenticarBot(req),d=parse(schemas.criar,auth.input),a=actor(auth);const result=await agenda.create(a,{profissionalId:d.profissionalId,servicoId:d.servicoId,dataHora:d.dataHora,clienteNome:d.clienteNome,clienteTelefone:a.telefoneConversa,upsellIds:d.adicionais,origem:'robo'},d.idempotencyKey);return {id:result.id,status:result.status,horario:result.horario,profissional:result.profissional,servico:result.servico,preco:result.preco,duracaoTotal:result.duracaoTotal,mensagem:`Reserva confirmada: ${result.servico}, ${result.horario} com ${result.profissional}.`}}
export async function lerReservaBot(req:Request,id:string){const auth=await autenticarBot(req),d=parse(schemas.ler,auth.input);if(d.agendamentoId!==id)throw new ForbiddenError('Reserva divergente da assinatura');return resumoReservaBot(actor(auth),id)}
export async function alterarReservaBot(req:Request,id:string,action:'reagendar'|'cancelar'){
 const auth=await autenticarBot(req),a=actor(auth)
 if(action==='reagendar'){const d=parse(schemas.alterar,auth.input);if(d.agendamentoId!==id)throw new ForbiddenError('Reserva divergente da assinatura');return agenda.change(a,'reagendar',{agendamentoId:id,novaDataHora:d.novaDataHora},d.idempotencyKey)}
 const d=parse(schemas.cancelar,auth.input);if(d.agendamentoId!==id)throw new ForbiddenError('Reserva divergente da assinatura');return agenda.change(a,'cancelar',{agendamentoId:id},d.idempotencyKey)
}
export async function conversaBot(req:Request,telefonePath:string,action:'consultar'|'pausar'|'retomar'){
 const auth=await autenticarBot(req),telefone=brazilPhone(telefonePath)
 if(!telefone||telefone!==auth.telefone)throw new NotFoundError('Conversa não encontrada')
 if(action==='consultar'){parse(schemas.consultarConversa,auth.input);const c=await db.conversaRobo.findUnique({where:{salonId_telefone:{salonId:auth.salonId,telefone}},select:{pausadaAte:true,motivoPausa:true}});return {pausada:!!c?.pausadaAte&&c.pausadaAte>new Date(),pausadaAte:c?.pausadaAte?.toISOString()??null,motivo:c?.motivoPausa??null}}
 const d=parse(schemas.pausa,auth.input);if(d.acao!==action)throw new ForbiddenError('Ação divergente da assinatura');const key=`bot:${action}:${d.idempotencyKey}`,fingerprint=createHash('sha256').update(JSON.stringify(d)).digest('hex'),now=new Date()
 return withSerializableTx(db,async tx=>{
  const active=await tx.integracaoSalao.findFirst({where:{salonId:auth.salonId,tipo:'WHATSAPP',status:'ATIVA',chaveRoboHash:auth.keyHash},select:{id:true}});if(!active)throw new ForbiddenError()
  const previous=await tx.eventoWhatsapp.findUnique({where:{salonId_chaveIdempotencia:{salonId:auth.salonId,chaveIdempotencia:key}}});if(previous){if(previous.hashCorpo!==fingerprint)throw new ConflictError('Chave reutilizada');return {ok:true,replay:true}}
  await tx.eventoWhatsapp.create({data:{salonId:auth.salonId,chaveIdempotencia:key,hashCorpo:fingerprint}})
  const existing=await tx.conversaRobo.findUnique({where:{salonId_telefone:{salonId:auth.salonId,telefone}}})
  const until=action==='pausar'?new Date(Math.max(now.getTime()+12*3600000,existing?.pausadaAte?.getTime()??0)):null
  const conversa=await tx.conversaRobo.upsert({where:{salonId_telefone:{salonId:auth.salonId,telefone}},create:{salonId:auth.salonId,telefone,pausadaAte:until,motivoPausa:action==='pausar'?d.motivo??'pediu_pessoa':null},update:{pausadaAte:until,motivoPausa:action==='pausar'?d.motivo??'pediu_pessoa':null}})
  if(action==='pausar'){
   const users=await tx.usuario.findMany({where:{salonId:auth.salonId,papel:'gestor'},select:{id:true}})
   const events:DomainEventDraft[]=[]
   for(const user of users){const n=await tx.notificacaoEquipe.create({data:{salonId:auth.salonId,destinatarioUsuarioId:user.id,tipo:'robo.pediu_pessoa',recursoId:conversa.id},select:{id:true}});events.push({eventType:'notificacao.nova' as const,schemaVersion:1 as const,salonId:auth.salonId,aggregateType:'NotificacaoEquipe' as const,aggregateId:n.id,occurredAt:now,payload:{salonId:auth.salonId,notificacaoId:n.id,destinatarioUsuarioId:user.id}})}
   await appendEvents(tx,{salonId:auth.salonId,actorId:'system:bot'},'bot:pausa',key,events)
  }
  return {ok:true,replay:false}
 })
}
