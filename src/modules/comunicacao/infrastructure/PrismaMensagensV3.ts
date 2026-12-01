import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ConflictError,NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { communicationCivil } from '../domain/CommunicationTime'
import { PrismaComunicacaoTx } from './PrismaComunicacaoTx'
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { MensagensRepo,MensagensTx,Candidate,MensagemV3 } from '../application/use-cases/MensagensV3'
export class PrismaMensagensV3 implements MensagensRepo{
 run<T>(salonId:string,ctx:TenantRequestContext|null,fn:(tx:MensagensTx)=>Promise<T>):Promise<T>{return withSerializableTx(db,async tx=>{
  if(ctx){const u=await tx.usuario.findUnique({where:{id:ctx.userId,salonId},select:{id:true,salonId:true,papel:true,profissionalId:true,profissional:{select:{salonId:true,ativo:true}}}});assertActiveIdentity(ctx,u?{userId:u.id,salonId:u.salonId,papel:u.papel,profissionalId:u.profissionalId,professionalSalonId:u.profissional?.salonId??null,professionalActive:u.profissional?.ativo??null}:null)}
  return fn(this.port(tx,salonId))
 })}
 private port(tx:Prisma.TransactionClient,salonId:string):MensagensTx{
  const communication=new PrismaComunicacaoTx(tx,salonId)
  const include={cliente:{select:{id:true,nome:true,telefone:true}}} as const
  const candidate=async(id:string):Promise<Candidate|null>=>{
   const [snapshot,c]=await Promise.all([communication.eligibility(id),tx.cliente.findFirst({where:{id,salonId},select:{email:true,aniversarioDia:true,aniversarioMes:true}})])
   return snapshot&&c?{...snapshot,...c}:null
  }
  return {
   salon:async()=>{const s=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true,nome:true,aniversarioAtivo:true,aniversarioTexto:true,cooldownPromoDias:true}});if(!s)throw new NotFoundError();return s},
   fila:async data=>{
    const s=await tx.salon.findUniqueOrThrow({where:{id:salonId},select:{timeZone:true}})
    const {civilDayBounds,toCivilDate,toIanaTimeZone}=await import('@/shared/civil-time')
    const bounds=s.timeZone?civilDayBounds(toCivilDate(data),toIanaTimeZone(s.timeZone)):{start:new Date(data+'T00:00Z'),end:new Date(new Date(data+'T00:00Z').getTime()+86400000)}
    return tx.mensagemDisparo.findMany({where:{salonId,canal:'WHATSAPP_LINK',cliente:{salonId,ativo:true},status:{in:['PENDENTE','ABERTA_WHATSAPP','ENVIADO','BLOQUEADO_REGRA']},createdAt:{lt:bounds.end},OR:[{status:'PENDENTE'},{createdAt:{gte:bounds.start}}]},include,orderBy:[{createdAt:'asc'},{id:'asc'}]})
   },
   mensagem:id=>tx.mensagemDisparo.findFirst({where:{id,salonId,cliente:{salonId}},include}),
   candidate,
   candidatas:async(input,now)=>{
    const s=await tx.salon.findUniqueOrThrow({where:{id:salonId},select:{timeZone:true}}),local=communicationCivil(now,s.timeZone)
    if(input.publico==='servico'&&!await tx.servico.findFirst({where:{id:input.servicoId,salonId},select:{id:true}}))throw new NotFoundError('Serviço não encontrado')
    const rows=await tx.cliente.findMany({where:{salonId,ativo:true,nome:{not:'Bloqueio de Horario'},...(input.publico==='servico'?{agendamentos:{some:{salonId,servicoId:input.servicoId,status:'finalizado'}}}:{}),...(input.publico==='aniversariantes_mes'?{aniversarioMes:local.getUTCMonth()+1}:{})},select:{id:true}})
    const all:Candidate[]=[]
    for(const row of rows){const c=await candidate(row.id);if(!c)continue
     all.push(c)
    }
    return all
   },
   aniversariantes: async (dia, mes) => {
    const clientes = await tx.cliente.findMany({
     where: { salonId, ativo: true, nome: { not: 'Bloqueio de Horario' }, aniversarioDia: dia, aniversarioMes: mes },
     select: { id: true, nome: true, telefone: true, optOutComunicacao: true },
    })
    if (!clientes.length) return []
    const contatos = await tx.mensagemDisparo.groupBy({
     by: ['clienteId'],
     where: {
      salonId, clienteId: { in: clientes.map(cliente => cliente.id) },
      tipo: { in: ['PROMOCAO', 'REATIVACAO', 'ANIVERSARIO'] },
      OR: [{ status: 'ENVIADO', enviadoEm: { not: null } }, { status: 'ABERTA_WHATSAPP', abertaEm: { not: null } }],
     },
     _max: { enviadoEm: true, abertaEm: true },
    })
    const ultimoPorCliente = new Map(contatos.map(({ clienteId, _max }) => {
     const { enviadoEm, abertaEm } = _max
     return [clienteId, enviadoEm && abertaEm ? (enviadoEm > abertaEm ? enviadoEm : abertaEm) : enviadoEm ?? abertaEm]
    }))
    return clientes.map(cliente => ({ ...cliente, telefone: cliente.telefone ?? '', ultimoContato: ultimoPorCliente.get(cliente.id) ?? null }))
   },
   enfileirarAniversarios: async mensagens => (await tx.mensagemDisparo.createMany({
    data: mensagens.map(mensagem => ({ ...mensagem, salonId, tipo: 'ANIVERSARIO', canal: 'WHATSAPP_LINK', status: 'PENDENTE' })),
    skipDuplicates: true,
   })).count,
   campanhaPorChave:async(key,input)=>{
    const c=await tx.campanhaComunicacao.findUnique({where:{salonId_operacaoId:{salonId,operacaoId:key}},include:{_count:{select:{mensagens:true}}}})
    if(!c)return null
    if(c.conteudo!==input.texto||c.publico!==input.publico||c.canal!==input.canal||c.servicoId!==(input.servicoId??null))throw new ConflictError('Chave de campanha reutilizada com outros dados')
    return {campanhaId:c.id,enfileiradas:c._count.mensagens}
   },
   campanha:async(input,key)=>tx.campanhaComunicacao.create({data:{salonId,nome:`Campanha ${input.publico}`,conteudo:input.texto,publico:input.publico,servicoId:input.servicoId,canal:input.canal,operacaoId:key},select:{id:true}}),
   mensagemCriar:async d=>{
    const old=await tx.mensagemDisparo.findUnique({where:{salonId_chaveIdempotencia:{salonId,chaveIdempotencia:d.key}},select:{id:true,conteudo:true,clienteId:true,canal:true}});if(old){if(d.key.startsWith('direta:')&&(old.conteudo!==d.conteudo||old.clienteId!==d.clienteId||old.canal!==d.canal))throw new ConflictError('Chave de mensagem reutilizada');return {id:old.id,criada:false}}
    const {key,...value}=d
    const row=await tx.mensagemDisparo.create({data:{...value,salonId,chaveIdempotencia:key,status:'PENDENTE'},select:{id:true}});return {id:row.id,criada:true}
   },
   validarOperacional:async(m,now)=>{
    if(m.tipo==='ANIVERSARIO'){const s=await tx.salon.findUniqueOrThrow({where:{id:salonId},select:{aniversarioAtivo:true,timeZone:true}});const c=await tx.cliente.findFirst({where:{id:m.clienteId,salonId,ativo:true},select:{aniversarioDia:true,aniversarioMes:true}}),local=communicationCivil(now,s.timeZone);if(!s.aniversarioAtivo||!c||c.aniversarioDia!==local.getUTCDate()||c.aniversarioMes!==local.getUTCMonth()+1)return 'ANIVERSARIO_DESATIVADO_OU_FORA_DO_DIA'}
    if(m.tipo==='LISTA_ESPERA'){
     const eventId=m.chaveIdempotencia?.split(':').at(-1)
     const e=eventId?await tx.domainEventOutbox.findFirst({where:{salonId,eventId,eventType:'lista-espera.vaga'},select:{aggregateId:true}}):null
     return e&&await tx.listaEspera.findFirst({where:{id:e.aggregateId,salonId,clienteId:m.clienteId,status:'avisada',reservadoAte:{gt:now}},select:{id:true}})?null:'OFERTA_EXPIRADA_OU_REMOVIDA'
    }
    if(!m.agendamentoId)return null
    const a=await communication.deliveryAppointment(m.agendamentoId,m.chaveIdempotencia?.startsWith('hook:')?m.chaveIdempotencia.split(':').at(-1)??null:null);if(!a||a.clienteId!==m.clienteId)return 'AGENDAMENTO_REMOVIDO_OU_ALTERADO'
    const s=await tx.salon.findUniqueOrThrow({where:{id:salonId},select:{timeZone:true}})
    const type:Record<string,string>={CONFIRMACAO:'agendamento.criado',LEMBRETE:'agendamento.lembrete',POS_ATENDIMENTO:'atendimento.concluido',ALTERACAO:'agendamento.alterado'}
    return {type:a.sourceEvent?.eventType??type[m.tipo]??m.tipo,payload:(a.sourceEvent?.payload??{}) as Record<string,unknown>,appointment:a,occurredAt:a.sourceEvent?.occurredAt??m.createdAt,timeZone:s.timeZone}
   },
   marcar:async(id,status,motivoStatus,now)=>{const result=await tx.mensagemDisparo.updateMany({where:{id,salonId,status:'PENDENTE',leaseOwner:null},data:{status,motivoStatus,...(status==='ABERTA_WHATSAPP'?{abertaEm:now}:{})}});if(result.count!==1)throw new ConflictError('Mensagem já processada')},
   modelos:async()=>(await tx.modeloMensagem.findMany({where:{salonId}})).map(m=>({tipo:m.tipo,canal:m.canal,ativo:m.ativo,texto:m.texto,variaveis:Array.isArray(m.variaveisPermitidas)?m.variaveisPermitidas.filter((x):x is string=>typeof x==='string'):[]})),
   salvarModelos:async modelos=>{for(const m of modelos)await tx.modeloMensagem.upsert({where:{salonId_tipo_canal:{salonId,tipo:m.tipo,canal:m.canal}},create:{salonId,tipo:m.tipo,canal:m.canal,ativo:m.ativo,texto:m.texto,variaveisPermitidas:m.variaveis},update:{ativo:m.ativo,texto:m.texto,variaveisPermitidas:m.variaveis}})},
   historico:async(cursor,clienteId)=>{
    const rows=await tx.mensagemDisparo.findMany({where:{salonId,cliente:{salonId},...(cursor?{id:{gt:cursor}}:{}),...(clienteId?{clienteId}:{})},include:{cliente:{select:{id:true,nome:true}}},orderBy:{id:'asc'},take:51})
    const page=rows.slice(0,50)
    return {itens:page.map(m=>({id:m.id,tipo:m.tipo,canal:m.canal,cliente:m.cliente,status:m.status,motivoStatus:m.motivoStatus,enviadoEm:m.enviadoEm?.toISOString()??null,criadoEm:m.createdAt.toISOString()})),nextCursor:rows.length>50?page[49].id:null}
   },
  }
 }
}
