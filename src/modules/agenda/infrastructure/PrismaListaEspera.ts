import { createHash } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { appendEvents, canonicalJSON } from '@/shared/events/transactional-outbox'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { EsperaRepository, EsperaTx } from '../application/ports/ListaEspera'
import { disponibilidadeV3 } from './PrismaDisponibilidadeV3'
export class PrismaListaEspera implements EsperaRepository {
 constructor(private readonly client:Prisma.TransactionClient|typeof db=db){}
 run<T>(fn:(tx:EsperaTx)=>Promise<T>):Promise<T>{
  return withSerializableTx(db,tx=>fn(this.port(tx)))
 }
 port(tx:Prisma.TransactionClient):EsperaTx {
  return {
   liberar:async(salonId,id,token,now)=>{
    const row=await tx.listaEspera.findFirst({where:{salonId,...(id?{id}:{ofertaToken:token??''}),status:'avisada',reservadoAte:{gt:now}}})
    if(!row) throw new NotFoundError('Oferta não encontrada ou expirada')
    await tx.listaEspera.update({where:{id:row.id,salonId},data:{status:'recusou',reservadoAte:now}})
   },
   listarPendentes:salonId=>tx.listaEspera.findMany({where:{salonId,status:{in:['aguardando','avisada']},cliente:{salonId,ativo:true},servico:{salonId,ativo:true}},orderBy:[{posicao:'asc'},{id:'asc'}]}),
   regras:async salonId=>{const s=await tx.salon.findUniqueOrThrow({where:{id:salonId}});return {ativa:s.listaEsperaAtiva,prazoMin:s.listaEsperaPrazoMin}},
   horarios:async(salonId,item,now)=>{const s=await tx.salon.findUniqueOrThrow({where:{id:salonId}});try {const servico=await tx.servico.findFirstOrThrow({where:{id:item.servicoId,salonId,ativo:true},select:{duracaoMinutos:true}});return ((await disponibilidadeV3({slug:s.slug,servicoId:item.servicoId,profissionalId:item.profissionalId??undefined,adicionais:[],data:item.data},now,tx)).horarios??[]).map(h=>({...h,duracaoMin:servico.duracaoMinutos}))}catch(e){if(e instanceof NotFoundError)return [];throw e}},
   atualizar:async(id,change)=>{await tx.listaEspera.update({where:{id},data:change})},
   avisar:async(item,h,now)=>{
    const actor={salonId:item.salonId,actorId:'system:lista-espera'}
    // Reconhecimento interno da oferta, atômico com sua reserva e evento; não é recibo de envio externo.
    await tx.idempotentOperation.create({data:{salonId:item.salonId,actorId:actor.actorId,operationScope:'lista-espera:avisar',operationId:item.id,requestFingerprint:createHash('sha256').update(canonicalJSON({listaEsperaId:item.id,ofertaToken:item.ofertaToken,inicio:h.inicio})).digest('hex'),result:{version:1,listaEsperaId:item.id}}})
    await appendEvents(tx,actor,'lista-espera:avisar',item.id,[{eventType:'lista-espera.vaga',schemaVersion:1,salonId:item.salonId,aggregateType:'ListaEspera',aggregateId:item.id,occurredAt:now,payload:{salonId:item.salonId,listaEsperaId:item.id,clienteId:item.clienteId,profissionalId:h.profissionalId,inicio:h.inicio,ofertaToken:item.ofertaToken,reservadoAte:item.reservadoAte?.toISOString(),link:`/${(await tx.salon.findUniqueOrThrow({where:{id:item.salonId},select:{slug:true}})).slug}/agendar?ofertaToken=${item.ofertaToken}`}}])
   },
   entrar:async(salonId,input,now)=>{
    const s=await tx.salon.findUniqueOrThrow({where:{id:salonId}})
    const response=await disponibilidadeV3({slug:s.slug,servicoId:input.servicoId,profissionalId:input.profissionalId,adicionais:[],mes:input.data.slice(0,7)},now,tx)
    if(!response.dias?.find(d=>d.data===input.data)?.listaEspera) throw new ValidationError('Lista disponível apenas em dia lotado dentro da janela')
    let c=await tx.cliente.findFirst({where:{salonId,telefone:input.clienteTelefone,ativo:true},select:{id:true}})
    if(!c) c=await tx.cliente.create({data:{salonId,nome:input.clienteNome,telefone:input.clienteTelefone,criadoPor:'publico',...(input.origem?{origem:input.origem}:{})},select:{id:true}})
    const existente=await tx.listaEspera.findFirst({where:{salonId,clienteId:c.id,data:input.data,servicoId:input.servicoId,status:{in:['aguardando','avisada']}},select:{id:true,posicao:true}})
    if(existente) return {...existente,criada:false}
    const last=await tx.listaEspera.aggregate({where:{salonId,data:input.data},_max:{posicao:true}})
    const nova=await tx.listaEspera.create({data:{salonId,clienteId:c.id,servicoId:input.servicoId,profissionalId:input.profissionalId??null,data:input.data,periodo:input.periodo,posicao:(last._max.posicao??0)+1,status:'aguardando'},select:{id:true,posicao:true}})
    return {...nova,criada:true}
   },
  }
 }
 async listar(salonId:string,data:string){return this.client.listaEspera.findMany({where:{salonId,data,cliente:{salonId,ativo:true},servico:{salonId}},select:{id:true,cliente:{select:{id:true,nome:true}},servico:{select:{id:true,nome:true}},profissional:{select:{id:true,nome:true}},periodo:true,posicao:true,status:true,avisadaEm:true,expiraEm:true,reservadoAte:true,inicioOferta:true,profissionalOfertaId:true,duracaoOfertaMin:true},orderBy:[{posicao:'asc'},{id:'asc'}]})}
}
