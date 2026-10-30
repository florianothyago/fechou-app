import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { validarAusencia } from '../application/ausencias'
import { OCCUPIED_APPOINTMENT_STATUSES } from '@/lib/agenda-status'
const itemSelect={id:true,salonId:true,profissionalId:true,tipo:true,inicio:true,fim:true,avisados:true,profissional:{select:{id:true,nome:true}}} as const
async function autorizacao(tx:Prisma.TransactionClient,ctx:TenantRequestContext) {
 const user=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{papel:true,profissionalId:true}})
 if(!user||user.papel!=='gestor'||user.profissionalId!==null) throw new ForbiddenError()
}
async function projetar(tx:Prisma.TransactionClient,salonId:string,item:Prisma.AusenciaProfissionalGetPayload<{select:typeof itemSelect}>) {
 const fim=new Date(`${item.fim}T00:00:00Z`);fim.setUTCDate(fim.getUTCDate()+1)
 const afetados=await tx.agendamento.findMany({where:{salonId,profissionalId:item.profissionalId,profissional:{salonId},cliente:{salonId,ativo:true},dataHora:{gte:new Date(`${item.inicio}T00:00:00Z`),lt:fim},status:{in:OCCUPIED_APPOINTMENT_STATUSES}},select:{id:true,dataHora:true,cliente:{select:{nome:true,telefone:true}}},orderBy:[{dataHora:'asc'},{id:'asc'}]})
 const avisados=Array.isArray(item.avisados)?item.avisados.filter((v):v is string=>typeof v==='string'):[]
 return {id:item.id,profissional:item.profissional,tipo:item.tipo,inicio:item.inicio,fim:item.fim,clientesAfetadas:new Set(afetados.map(a=>a.cliente.telefone)).size,avisadas:afetados.filter(a=>avisados.includes(a.id)).length,afetados:afetados.map(a=>({agendamentoId:a.id,clienteNome:a.cliente.nome,telefone:a.cliente.telefone,dataHora:a.dataHora.toISOString().slice(0,16)}))}
}
export class PrismaAusencias {
 async listar(salonId:string,desde:string){
  return withSerializableTx(db,async tx=>{
   const rows=await tx.ausenciaProfissional.findMany({where:{salonId,fim:{gte:desde},profissional:{salonId}},select:itemSelect,orderBy:[{inicio:'asc'},{id:'asc'}]})
   return Promise.all(rows.map(async r=>{const {afetados,...item}=await projetar(tx,salonId,r);return item}))
  })
 }
 async criar(ctx:TenantRequestContext,input:ReturnType<typeof validarAusencia>){
  return withSerializableTx(db,async tx=>{
   await autorizacao(tx,ctx)
   if(!await tx.profissional.findFirst({where:{id:input.profissionalId,salonId:ctx.salonId,ativo:true},select:{id:true}})) throw new NotFoundError('Profissional não encontrada')
   const item=await tx.ausenciaProfissional.create({data:{...input,salonId:ctx.salonId,criadoPor:ctx.userId},select:itemSelect})
   await tx.configuracaoHistorico.create({data:{salonId:ctx.salonId,usuarioId:ctx.userId,secao:'ausencias',antes:{},depois:{id:item.id,...input}}})
   return projetar(tx,ctx.salonId,item)
  })
 }
 async remover(ctx:TenantRequestContext,id:string){
  return withSerializableTx(db,async tx=>{
   await autorizacao(tx,ctx)
   const item=await tx.ausenciaProfissional.findFirst({where:{id,salonId:ctx.salonId},select:itemSelect})
   if(!item) throw new NotFoundError()
   await tx.ausenciaProfissional.delete({where:{id,salonId:ctx.salonId}})
   await tx.configuracaoHistorico.create({data:{salonId:ctx.salonId,usuarioId:ctx.userId,secao:'ausencias',antes:{id,tipo:item.tipo,inicio:item.inicio,fim:item.fim,profissionalId:item.profissionalId,avisados:item.avisados},depois:{removida:true}}})
   return {ok:true}
  })
 }
 async avisar(ctx:TenantRequestContext,id:string,agendamentoId:unknown){
  if(typeof agendamentoId!=='string'||!agendamentoId) throw new ValidationError('Agendamento obrigatório')
  return withSerializableTx(db,async tx=>{
   await autorizacao(tx,ctx)
   const item=await tx.ausenciaProfissional.findFirst({where:{id,salonId:ctx.salonId},select:itemSelect})
   if(!item) throw new NotFoundError()
   const dto=await projetar(tx,ctx.salonId,item)
   if(!dto.afetados.some(a=>a.agendamentoId===agendamentoId)) throw new NotFoundError('Agendamento não afetado')
   const avisados=Array.isArray(item.avisados)?item.avisados.filter((v):v is string=>typeof v==='string'):[]
   await tx.ausenciaProfissional.update({where:{id,salonId:ctx.salonId},data:{avisados:[...new Set([...avisados,agendamentoId])]}})
   const updated={...item,avisados:[...new Set([...avisados,agendamentoId])]}
   const {afetados,...result}=await projetar(tx,ctx.salonId,updated)
   return result
  })
 }
}
