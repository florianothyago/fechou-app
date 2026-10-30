import {createHash} from 'node:crypto'
import {z} from 'zod'
import {db} from '@/lib/db'
import {brazilPhone} from '@/modules/clientes'
import {withSerializableTx} from '@/shared/serializable-retry/with-serializable-tx'
import {appendEvents} from '@/shared/events/transactional-outbox'
import {ConflictError,NotFoundError,UnauthorizedError,ValidationError} from '@/shared/errors/domain-errors'
import {communicationCivil} from '../domain/CommunicationTime'
import {pausaPorEco,transicaoStatus,verificarAssinaturaWhatsapp} from '../application/use-cases/WhatsAppStatusV3'
const id=z.string().min(1).max(200),base={salonId:id,idempotencyKey:z.string().regex(/^[A-Za-z0-9:_-]{1,200}$/),ocorridoEm:z.string().datetime({offset:true})}
const statusSchema=z.object({...base,mensagemId:id,status:z.enum(['ENVIADO','ENTREGUE','LIDO','FALHOU']),provedorMensagemId:z.string().min(1).max(300).optional(),erro:z.object({codigo:z.string().max(100),detalhe:z.string().max(1000).optional()}).strict().optional()}).strict()
const conversationSchema=z.object({...base,telefoneConversa:z.string().min(10).max(30)}).strict()
type Tipo='status'|'eco'|'entrada'
export async function receberWhatsapp(tipo:Tipo,body:string,timestamp:string,signature:string,now=new Date()){
 if(Buffer.byteLength(body)>16384)throw new ValidationError('Corpo muito grande')
 let raw:unknown;try{raw=JSON.parse(body)}catch{throw new UnauthorizedError()}
 const parsed=(tipo==='status'?statusSchema:conversationSchema).safeParse(raw)
 if(!parsed.success)throw new UnauthorizedError()
 const data=parsed.data,integracao=await db.integracaoSalao.findUnique({where:{salonId_tipo:{salonId:data.salonId,tipo:'WHATSAPP'}},select:{status:true,segredoWebhookRef:true}})
 const ref=integracao?.segredoWebhookRef??'',secret=/^FECHOU_WEBHOOK_SECRET_[A-Z0-9_]{1,100}$/.test(ref)?process.env[ref]:undefined
 if(integracao?.status!=='ATIVA'||!secret||!verificarAssinaturaWhatsapp({body,timestamp,signature,secret,now}))throw new UnauthorizedError()
 const ocorrido=new Date(data.ocorridoEm);if(ocorrido>now)throw new ValidationError('Instante futuro inválido')
 const hashCorpo=createHash('sha256').update(body).digest('hex'),key=`${tipo}:${data.idempotencyKey}`
 return withSerializableTx(db,async tx=>{
  const active=await tx.integracaoSalao.findUnique({where:{salonId_tipo:{salonId:data.salonId,tipo:'WHATSAPP'}},select:{status:true,segredoWebhookRef:true}})
  if(active?.status!=='ATIVA'||active.segredoWebhookRef!==ref)throw new UnauthorizedError()
  const old=await tx.eventoWhatsapp.findUnique({where:{salonId_chaveIdempotencia:{salonId:data.salonId,chaveIdempotencia:key}}})
  if(old){if(old.hashCorpo!==hashCorpo)throw new ConflictError('Chave reutilizada com outro conteúdo');return {ok:true,replay:true}}
  await tx.eventoWhatsapp.create({data:{salonId:data.salonId,chaveIdempotencia:key,hashCorpo,recebidoEm:now}})
  if(tipo==='status'){
   const v=statusSchema.parse(data),message=await tx.mensagemDisparo.findFirst({where:{id:v.mensagemId,salonId:v.salonId},select:{id:true,status:true,canal:true,categoriaMeta:true,provedorMensagemId:true,usoContabilizadoEm:true,enviadoEm:true}})
   if(!message||message.canal!=='WEBHOOK')throw new NotFoundError()
   if(message.provedorMensagemId&&v.provedorMensagemId&&message.provedorMensagemId!==v.provedorMensagemId)throw new ConflictError('Identificador do provedor divergente')
   const next=transicaoStatus(message.status,v.status)
   if(next!==message.status){
    await tx.mensagemDisparo.update({where:{id:message.id,salonId:v.salonId},data:{status:next,...(v.provedorMensagemId?{provedorMensagemId:v.provedorMensagemId}:{}),...(next==='FALHOU'?{erroDetalhe:v.erro?.codigo??'FALHOU'}:{}),...(['ENVIADO','ENTREGUE','LIDO'].includes(next)&&!message.enviadoEm?{enviadoEm:ocorrido}:{})}})
    if(['ENVIADO','ENTREGUE','LIDO'].includes(next)&&message.categoriaMeta&&!message.usoContabilizadoEm){const mark=await tx.mensagemDisparo.updateMany({where:{id:message.id,salonId:v.salonId,usoContabilizadoEm:null},data:{usoContabilizadoEm:ocorrido}});if(mark.count){const salon=await tx.salon.findUniqueOrThrow({where:{id:v.salonId},select:{timeZone:true}}),mes=communicationCivil(ocorrido,salon.timeZone).toISOString().slice(0,7);await tx.usoMensagemMensal.upsert({where:{salonId_mes_categoria:{salonId:v.salonId,mes,categoria:message.categoriaMeta}},create:{salonId:v.salonId,mes,categoria:message.categoriaMeta,quantidade:1},update:{quantidade:{increment:1}}})}}
    await appendEvents(tx,{salonId:v.salonId,actorId:'system:whatsapp'},'whatsapp:status',key,[{eventType:'mensagem.status',schemaVersion:1,salonId:v.salonId,aggregateType:'MensagemDisparo',aggregateId:v.mensagemId,occurredAt:now,payload:{salonId:v.salonId,mensagemId:v.mensagemId,status:next}}])
   }
  } else {
   const v=conversationSchema.parse(data),telefone=brazilPhone(v.telefoneConversa);if(!telefone)throw new ValidationError('Telefone inválido')
   const oldConversation=await tx.conversaRobo.findUnique({where:{salonId_telefone:{salonId:v.salonId,telefone}}})
   if(tipo==='eco') {const pausadaAte=pausaPorEco(ocorrido,oldConversation?.pausadaAte??null,now),motivoPausa=oldConversation?.pausadaAte&&oldConversation.pausadaAte.getTime()>ocorrido.getTime()+12*3600000?oldConversation.motivoPausa:'eco_gestora';await tx.conversaRobo.upsert({where:{salonId_telefone:{salonId:v.salonId,telefone}},create:{salonId:v.salonId,telefone,pausadaAte,motivoPausa},update:{pausadaAte,motivoPausa}})}
   else if(!oldConversation?.ultimaEntradaClienteEm||ocorrido>oldConversation.ultimaEntradaClienteEm)await tx.conversaRobo.upsert({where:{salonId_telefone:{salonId:v.salonId,telefone}},create:{salonId:v.salonId,telefone,ultimaEntradaClienteEm:ocorrido},update:{ultimaEntradaClienteEm:ocorrido}})
  }
  return {ok:true,replay:false}
 })
}
