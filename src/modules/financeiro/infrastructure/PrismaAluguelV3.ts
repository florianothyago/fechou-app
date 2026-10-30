import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ConflictError,NotFoundError } from '@/shared/errors/domain-errors'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { validarAluguel } from '../application/use-cases/AluguelV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
export async function registrarAluguel(ctx:TenantRequestContext,profissionalId:string,input:unknown,key:string){
 requireRole(ctx,['gestor']);const d=validarAluguel(input),chaveIdempotencia=`aluguel:receber:${key}`
 return withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const previous=await tx.recebimentoAluguel.findUnique({where:{salonId_chaveIdempotencia:{salonId:ctx.salonId,chaveIdempotencia}}})
  if(previous){if(previous.registradoPor!==ctx.userId||previous.profissionalId!==profissionalId||previous.mes!==d.mes||previous.valorCentavos!==d.valorCentavos||previous.forma!==d.forma)throw new ConflictError('Chave já usada em outro recebimento');return previous}
  if(!await tx.profissional.findFirst({where:{id:profissionalId,salonId:ctx.salonId,ativo:true,tipoVinculo:'sublocada'},select:{id:true}}))throw new NotFoundError('Sublocada não encontrada')
  return tx.recebimentoAluguel.create({data:{salonId:ctx.salonId,profissionalId,registradoPor:ctx.userId,chaveIdempotencia,...d}})
 })
}
export async function estornarAluguel(ctx:TenantRequestContext,id:string,key:string){
 requireRole(ctx,['gestor']);const chaveIdempotencia=`aluguel:estornar:${key}`
 return withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const previous=await tx.recebimentoAluguel.findUnique({where:{salonId_chaveIdempotencia:{salonId:ctx.salonId,chaveIdempotencia}}})
  if(previous){if(previous.registradoPor!==ctx.userId||previous.estornoDeId!==id)throw new ConflictError('Chave já usada em outro estorno');return previous}
  const original=await tx.recebimentoAluguel.findFirst({where:{id,salonId:ctx.salonId,estornoDeId:null},include:{estorno:true}})
  if(!original)throw new NotFoundError('Recebimento não encontrado')
  if(original.estorno)throw new ConflictError('Recebimento já estornado')
  return tx.recebimentoAluguel.create({data:{salonId:ctx.salonId,profissionalId:original.profissionalId,mes:original.mes,valorCentavos:-original.valorCentavos,forma:original.forma,registradoPor:ctx.userId,chaveIdempotencia,estornoDeId:original.id}})
 })
}
