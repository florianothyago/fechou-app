import { instantToCivilDateTime,toInstant,toIanaTimeZone } from '@/shared/civil-time'
import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { Prisma, PrismaClient } from '@prisma/client'
import type {
  ClienteTx,
  CustomerHistorySnapshot,
  CustomerWrite,
  IClientesRepository,
  RetentionCandidate,
} from '../application/ports/IClientesRepository'
import { buildCustomerHistoryResult } from '../application/use-cases/ClientesUseCases'

export class PrismaClientesRepository implements IClientesRepository {
 constructor(private readonly client: PrismaClient = db) {}

 private async assertCurrentActor(client: PrismaClient | Prisma.TransactionClient, ctx: TenantRequestContext) {
  const userDelegate = (client as unknown as { usuario?: { findUnique?: PrismaClient['usuario']['findUnique'] } }).usuario
  if (!userDelegate?.findUnique) return
  const user = await userDelegate.findUnique({
   where: { id: ctx.userId, salonId: ctx.salonId },
   select: { id: true, salonId: true, profissionalId: true, papel: true, profissional: { select: { salonId: true, ativo: true } } },
  })
  const snapshot: ActiveIdentitySnapshot | null = user
   ? {
      userId: user.id,
      salonId: user.salonId,
      papel: user.papel,
      profissionalId: user.profissionalId ?? null,
      professionalSalonId: user.profissional?.salonId ?? null,
      professionalActive: user.profissional?.ativo ?? null,
     }
   : null
  assertActiveIdentity(ctx, snapshot)
 }

 unitOfWork(ctx: TenantRequestContext): IUnitOfWork<ClienteTx> {
  return {
   run: <R>(work: (tx: ClienteTx) => Promise<R>): Promise<R> =>
    withSerializableTx(this.client, async (tx) => {
     await this.assertCurrentActor(tx, ctx)
     const port: ClienteTx = {
      activeCustomer: (id: string) =>
       tx.cliente.findFirst({
        where: { id, salonId: ctx.salonId, ativo: true },
        select: { id: true },
       }),
      insertCustomer: (value: CustomerWrite) =>
       tx.cliente.create({
        data: {
         salonId: ctx.salonId,
         nome: value.nome,
         telefone: value.telefone ?? '',
         optOutComunicacao: value.optOutComunicacao ?? false,
         ativo: true,
        },
        select: { id: true, nome: true, telefone: true, optOutComunicacao: true },
       }),
      updateCustomer: (id: string, value: CustomerWrite) =>
       tx.cliente.update({
        where: { id, salonId: ctx.salonId },
        data: {
         nome: value.nome,
         ...(value.telefone !== undefined ? { telefone: value.telefone } : {}),
         ...(value.optOutComunicacao !== undefined ? { optOutComunicacao: value.optOutComunicacao } : {}),
        },
        select: { id: true, nome: true, telefone: true, optOutComunicacao: true },
       }),
     }
     return work(port)
    }),
  }
 }

 async list(ctx:TenantRequestContext){
  await this.assertCurrentActor(this.client, ctx)
  return this.client.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},select:{id:true,nome:true,telefone:true,optOutComunicacao:true},orderBy:{nome:'asc'}})
 }

 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}){
  return this.unitOfWork(ctx).run(async tx=>{
   if(input.id){
    if(!await tx.activeCustomer(input.id))throw new NotFoundError('Cliente nao encontrado')
    return tx.updateCustomer(input.id,input)
   }
   return tx.insertCustomer(input)
  })
 }

 async retentionCandidates(ctx:TenantRequestContext,now:Date):Promise<RetentionCandidate[]>{
  await this.assertCurrentActor(this.client, ctx)
  const salon=await this.client.salon.findUniqueOrThrow({where:{id:ctx.salonId}})
  const local=(d:Date)=>salon.timeZone?new Date(instantToCivilDateTime(toInstant(d),toIanaTimeZone(salon.timeZone)).slice(0,19)+'Z'):d
  const localNow=local(now)
  const customers=await this.client.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},include:{agendamentos:{where:{salonId:ctx.salonId,OR:[{status:'finalizado'},{status:{in:['agendado','confirmado','em_andamento','em_atendimento']},dataHora:{gte:localNow}}]},orderBy:{dataHora:'asc'}},mensagens:{where:{salonId:ctx.salonId,tipo:{in:['REATIVACAO','PROMOCAO','ANIVERSARIO']},OR:[{status:'ENVIADO',enviadoEm:{not:null}},{status:'ABERTA_WHATSAPP',abertaEm:{not:null}}]},select:{enviadoEm:true,abertaEm:true}}}})
  return customers.map(c=>({id:c.id,nome:c.nome,telefone:c.telefone,retention:{ativo:c.ativo,optOutComunicacao:c.optOutComunicacao,telefone:c.telefone,datasVisitasFinalizadasUTC:c.agendamentos.filter(a=>a.status==='finalizado').map(a=>a.dataHora),temAgendamentoFuturoAtivo:c.agendamentos.some(a=>a.status!=='finalizado'),dataUltimoDisparoPromoOuReativacaoUTC:(()=>{const last=c.mensagens.flatMap(m=>[m.enviadoEm,m.abertaEm]).filter((d):d is Date=>d!==null).sort((a,b)=>b.getTime()-a.getTime())[0];return last?local(last):null})(),hojeUTC:localNow,cicloDefaultSalaoDias:salon.cicloRetornoPadraoDias,cooldownDias:salon.cooldownPromoDias}}))
 }

 async historyData(ctx: TenantRequestContext, id: string): Promise<CustomerHistorySnapshot | null> {
  await this.assertCurrentActor(this.client, ctx)
  const salonId = ctx.salonId
  const cliente = await this.client.cliente.findFirst({
   where: { id, salonId, ativo: true },
   select: { id: true, nome: true, telefone: true },
  })
  if (!cliente) return null

  const agendamentos = await this.client.agendamento.findMany({
   where: { clienteId: id, salonId },
   include: {
    profissional: { select: { nome: true } },
    servico: { select: { nome: true, precoBase: true } },
    adicionais: { include: { adicional: { select: { nome: true, preco: true } } } },
    pagamentos: { take: 1, select: { valorTotal: true, formaPagamento: true } },
   },
   orderBy: { dataHora: 'desc' },
  })

  return {
   customer: { id: cliente.id, nome: cliente.nome, telefone: cliente.telefone },
   appointments: agendamentos.map((a) => ({
    id: a.id,
    dataHora: a.dataHora,
    status: a.status,
    profissional: { nome: a.profissional.nome },
    servico: { nome: a.servico.nome, precoBase: a.servico.precoBase },
    adicionais: a.adicionais.map((ad) => ({
     adicional: { nome: ad.adicional.nome, preco: ad.adicional.preco },
    })),
    pagamentos: a.pagamentos.map((p) => ({
     valorTotal: p.valorTotal,
     formaPagamento: p.formaPagamento,
    })),
   })),
  }
 }

 async history(ctx:TenantRequestContext,id:string){
  const snapshot = await this.historyData(ctx, id)
  if (!snapshot) throw new NotFoundError('Cliente nao encontrado')
  return buildCustomerHistoryResult(snapshot)
 }
}
