import { duracaoTotalAgendamento } from '@/lib/agenda-duration'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import { formatHoraAgendamento,getDayBoundsUTC,minutosDoDia,parseLocalDateTime } from '@/shared/civil-time/agenda-time'
import { ConflictError,ForbiddenError,NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { executeOperation,type EventDraft } from '@/shared/events/transactional-outbox'
import { bookingGrant } from '@/shared/http/public-booking'
import { Prisma,type PrismaClient } from '@prisma/client'
import { z } from 'zod'
import type { AgendaActor,AgendaBlockCommand,AgendaChangeInput,AgendaCreateInput,IAgendaRepository } from '../application/ports/IAgendaRepository'
import { assertMutable } from '../domain/AgendamentoStatusMachine'
import { temSobreposicao } from '../domain/DisponibilidadeEngine'
const createdSchema=z.object({id:z.string(),horario:z.string(),cliente:z.string(),profissional:z.string(),servico:z.string(),upsells:z.array(z.string()),status:z.string(),precoCentavos:z.number(),duracaoTotal:z.number(),accessToken:z.string().optional()})
const changedSchema=z.object({ok:z.boolean(),status:z.string().optional(),dataHoraIso:z.string().optional()})
const blockedSchema=z.object({ok:z.boolean(),bloqueio:z.object({id:z.string(),profissionalId:z.string(),horario:z.string(),data:z.string(),motivo:z.string().nullable(),status:z.string()})})
export class PrismaAgendaRepository implements IAgendaRepository {
  constructor(private readonly client:PrismaClient=db){}
  private command(actor:AgendaActor,scope:string,id:string,input:object){return {...actor,operationScope:scope,operationId:id,input:input as Prisma.InputJsonValue}}
  private async assertCurrentActor(tx:Prisma.TransactionClient,actor:AgendaActor){
    if(actor.role==='public')return
    const userId=actor.actorId.startsWith('user:')?actor.actorId.slice(5):actor.actorId
    const userDelegate=(tx as unknown as {usuario?:{findUnique?:PrismaClient['usuario']['findUnique']}}).usuario
    if(!userDelegate?.findUnique)return
    const user=await userDelegate.findUnique({
      where:{id:userId,salonId:actor.salonId},
      select:{id:true,salonId:true,profissionalId:true,profissional:{select:{salonId:true,ativo:true}}},
    })
    const snapshot:ActiveIdentitySnapshot|null=user?{
      userId:user.id,
      salonId:user.salonId,
      profissionalId:user.profissionalId??null,
      professionalSalonId:user.profissional?.salonId??null,
      professionalActive:user.profissional?.ativo??null,
    }:null
    assertActiveIdentity({
      userId,
      salonId:actor.salonId,
      role:actor.role,
      profissionalId:actor.profissionalId??null,
    },snapshot)
  }
  private async owned(tx:Prisma.TransactionClient,actor:AgendaActor,id:string){
    await this.assertCurrentActor(tx,actor)
    const a=await tx.agendamento.findFirst({where:{id,salonId:actor.salonId},include:{servico:true,profissional:true,cliente:true,adicionais:{include:{adicional:true}}}})
    if(!a)throw new NotFoundError('Agendamento nao encontrado')
    if(actor.role==='profissional'&&a.profissionalId!==actor.profissionalId)throw new ForbiddenError('Acesso negado: profissional so pode operar agendamento proprio')
    if(actor.role==='public'&&(a.publicActorId!==actor.actorId||actor.bookingId!==a.id))throw new ForbiddenError('Autorização pública revogada ou pertence a outro ator')
    if([a.servico,a.profissional,a.cliente].some(row=>row.salonId!==actor.salonId))throw new ForbiddenError('Relacionamento fora do salão')
    return a
  }
  private async slot(tx:Prisma.TransactionClient,salonId:string,profissionalId:string,date:Date,duration:number,ignoreId?:string){
    const {start,end}=getDayBoundsUTC(date.toISOString().slice(0,10))
    const salon=await tx.salon.findUniqueOrThrow({where:{id:salonId}})
    const begin=minutosDoDia(date),finish=begin+duration
    if(!Number.isInteger(duration)||duration<1||finish>1440||begin<salon.horaAbertura||finish>salon.horaFechamento)throw new ValidationError('Horario fora do expediente')
    const rows=await tx.agendamento.findMany({where:{salonId,profissionalId,dataHora:{gte:start,lt:end},status:{in:OCCUPIED_APPOINTMENT_STATUSES},...(ignoreId?{id:{not:ignoreId}}:{})},include:{servico:true,adicionais:{include:{adicional:true}}}})
    if(rows.some(a=>temSobreposicao(begin,finish,minutosDoDia(a.dataHora),minutosDoDia(a.dataHora)+duracaoTotalAgendamento(a))))throw new ConflictError('Horario indisponivel: conflito de horario')
  }
  private changedEvent(actor:AgendaActor,a:{id:string;clienteId:string;profissionalId:string},reason:'reagendado'|'cancelado',date?:Date):EventDraft{
    return {salonId:actor.salonId,aggregateType:'Agendamento',aggregateId:a.id,eventType:'agendamento.alterado',schemaVersion:1,occurredAt:new Date(),payload:{salonId:actor.salonId,agendamentoId:a.id,clienteId:a.clienteId,profissionalId:a.profissionalId,motivo:reason,...(date?{novaDataHoraIso:date.toISOString()}:{})}}
  }
  async create(actor:AgendaActor,input:AgendaCreateInput,id:string){
    const date=parseLocalDateTime(input.dataHora)
    const result=await executeOperation(this.client,this.command(actor,'agenda:create',id,input),async tx=>{
      await this.assertCurrentActor(tx,actor)
      if(!await tx.salon.findUnique({where:{id:actor.salonId}}))throw new NotFoundError('Salao nao encontrado')
      if(actor.role==='public'){
        const previous=await tx.idempotentOperation.findUnique({where:{salonId_operationScope_operationId:{salonId:actor.salonId,operationScope:'agenda:create',operationId:id}}})
        if(previous){
          const bookingId=(previous.result as {id?:string}|null)?.id
          if(previous.actorId!==actor.actorId||!bookingId||!await tx.agendamento.findFirst({where:{id:bookingId,salonId:actor.salonId,publicActorId:actor.actorId}}))throw new ForbiddenError('Autorização pública revogada ou pertence a outro ator')
        }
      }
    },async tx=>{
      const professional=await tx.profissional.findFirst({where:{id:input.profissionalId,salonId:actor.salonId,ativo:true}})
      const service=await tx.servico.findFirst({where:{id:input.servicoId,salonId:actor.salonId,ativo:true},include:{upsells:{include:{adicional:true}}}})
      if(!professional||!service)throw new ValidationError('Profissional ou servico nao encontrado')
      const extras:Array<{id:string;nome:string;preco:number;duracaoMinutos:number}>=[]
      for(const extraId of new Set<string>(input.upsellIds??[])){
        const e=service.upsells.find(e=>e.adicionalId===extraId)?.adicional
        if(!e||!e.ativo||e.salonId!==actor.salonId)throw new NotFoundError('Adicional nao encontrado')
        extras.push(e)
      }
      const duration=service.duracaoMinutos+extras.reduce((sum,e)=>sum+e.duracaoMinutos,0)
      await this.slot(tx,actor.salonId,professional.id,date,duration)
      let customer=actor.role!=='public'&&input.clienteId?await tx.cliente.findFirst({where:{id:input.clienteId,salonId:actor.salonId,ativo:true}}):null
      if(actor.role!=='public'&&input.clienteId&&!customer)throw new NotFoundError('Cliente nao encontrado')
      if(!customer){
        if(!String(input.clienteNome??'').trim())throw new ValidationError('clienteNome obrigatorio')
        const phone=String(input.clienteTelefone??'').replace(/\D/g,'')
        if(phone)customer=await tx.cliente.findFirst({where:{salonId:actor.salonId,telefone:phone,ativo:true}})
        if(!customer)customer=await tx.cliente.create({data:{salonId:actor.salonId,nome:String(input.clienteNome).trim(),telefone:phone}})
      }
      const a=await tx.agendamento.create({data:{salonId:actor.salonId,clienteId:customer.id,profissionalId:professional.id,servicoId:service.id,dataHora:date,status:'agendado',publicActorId:actor.role==='public'?actor.actorId:null}})
      for(const extra of extras)await tx.agendamentoAdicional.create({data:{agendamentoId:a.id,adicionalId:extra.id,profissionalId:professional.id}})
      const price=Math.round((service.precoBase+extras.reduce((sum,e)=>sum+e.preco,0))*100)
      return {result:{id:a.id,horario:formatHoraAgendamento(date),cliente:customer.nome,profissional:professional.nome,servico:service.nome,upsells:extras.map(e=>e.nome),status:'agendado',precoCentavos:price,duracaoTotal:duration,...(actor.role==='public'?{accessToken:await bookingGrant(actor.actorId,actor.salonId,a.id)}:{})},events:[{salonId:actor.salonId,aggregateType:'Agendamento',aggregateId:a.id,eventType:'agendamento.criado',schemaVersion:1,occurredAt:new Date(),payload:{salonId:actor.salonId,agendamentoId:a.id,clienteId:customer.id,profissionalId:professional.id,servicoId:service.id,dataHoraIso:date.toISOString(),valorEstimado:price}}]}
    })
    const receipt=createdSchema.parse(result)
    return {...receipt,preco:receipt.precoCentavos/100}
  }
  async change(actor:AgendaActor,action:'reagendar'|'cancelar'|'no-show'|'adicional',input:AgendaChangeInput,id:string){
    const result=await executeOperation(this.client,this.command(actor,`agenda:${action}:${input.agendamentoId}`,id,input),async tx=>{await this.owned(tx,actor,input.agendamentoId)},async tx=>{
      const a=await this.owned(tx,actor,input.agendamentoId);assertMutable(a.status)
      if(action==='reagendar'){
        const date=parseLocalDateTime(input.novaDataHora??`${input.novaData}T${input.novaHora}:00`)
        const same=a.dataHora.getTime()===date.getTime()&&(input.observacoes===undefined||a.observacoes===String(input.observacoes))
        if(same)return {result:{ok:true,status:a.status,dataHoraIso:date.toISOString()},events:[]}
        await this.slot(tx,actor.salonId,a.profissionalId,date,duracaoTotalAgendamento(a),a.id)
        await tx.agendamento.update({where:{id:a.id,salonId:actor.salonId},data:{dataHora:date,...(input.observacoes!==undefined?{observacoes:String(input.observacoes)}:{})}})
        return {result:{ok:true,status:a.status,dataHoraIso:date.toISOString()},events:[this.changedEvent(actor,a,'reagendado',date)]}
      }
      if(action==='adicional'){
        const extra=await tx.adicional.findFirst({where:{id:input.adicionalId,salonId:actor.salonId,ativo:true,servicosVinculados:{some:{servicoId:a.servicoId}}}})
        if(!extra)throw new NotFoundError('Adicional nao encontrado')
        if(a.adicionais.some(e=>e.adicionalId===extra.id))return {result:{ok:true},events:[]}
        await this.slot(tx,actor.salonId,a.profissionalId,a.dataHora,duracaoTotalAgendamento(a)+extra.duracaoMinutos,a.id)
        await tx.agendamentoAdicional.create({data:{agendamentoId:a.id,adicionalId:extra.id,profissionalId:a.profissionalId}})
        return {result:{ok:true},events:[this.changedEvent(actor,a,'reagendado',a.dataHora)]}
      }
      const status=action==='cancelar'?'cancelado':'nao_compareceu'
      await tx.agendamento.update({where:{id:a.id,salonId:actor.salonId},data:{status}})
      return {result:{ok:true,status},events:action==='cancelar'?[this.changedEvent(actor,a,'cancelado')]:[]}
    })
    return changedSchema.parse(result)
  }
  async block(actor:AgendaActor,input:AgendaBlockCommand,id:string){
    const date=parseLocalDateTime(input.dataHora??`${input.data}T${input.horaInicio}:00`)
    const result=await executeOperation(this.client,this.command(actor,'agenda:block',id,input),async tx=>{
      await this.assertCurrentActor(tx,actor)
      if(!await tx.profissional.findFirst({where:{id:input.profissionalId,salonId:actor.salonId,ativo:true}}))throw new NotFoundError('Profissional nao encontrado')
    },async tx=>{
      await this.slot(tx,actor.salonId,input.profissionalId,date,input.duracaoMinutos)
      const service=await tx.servico.findFirst({where:{salonId:actor.salonId,ativo:true}});if(!service)throw new ValidationError('Nenhum servico cadastrado no salao')
      let customer=await tx.cliente.findFirst({where:{salonId:actor.salonId,nome:'Bloqueio de Horario'}})
      if(!customer)customer=await tx.cliente.create({data:{salonId:actor.salonId,nome:'Bloqueio de Horario',telefone:'00000000000'}})
      const a=await tx.agendamento.create({data:{salonId:actor.salonId,clienteId:customer.id,profissionalId:input.profissionalId,servicoId:service.id,dataHora:date,status:'bloqueado',duracaoMinutos:input.duracaoMinutos,observacoes:input.motivo??'Bloqueio de Horario'}})
      return {result:{ok:true,bloqueio:{id:a.id,profissionalId:a.profissionalId,horario:formatHoraAgendamento(date),data:date.toISOString().slice(0,10),motivo:a.observacoes,status:'bloqueado'}},events:[]}
    })
    return blockedSchema.parse(result)
  }
  async unblock(actor:AgendaActor,id:string,op:string){
    const result=await executeOperation(this.client,this.command(actor,`agenda:unblock:${id}`,op,{id}),async tx=>{await this.owned(tx,actor,id)},async tx=>{
      const a=await this.owned(tx,actor,id);if(a.status!=='bloqueado')throw new ValidationError('Não é bloqueio')
      await tx.agendamento.update({where:{id,salonId:actor.salonId},data:{status:'cancelado'}})
      return {result:{ok:true},events:[]}
    })
    return changedSchema.parse(result)
  }
}
