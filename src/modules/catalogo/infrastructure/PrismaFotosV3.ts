import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { db } from '@/lib/db'
import { ForbiddenError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { proximaOrdem, validarOrdemFotos, validarEnvioFoto } from '../application/fotos'
import { fotosMemoria } from './ArmazenamentoFotosMemoria'
import { obterArmazenamentoDeFotos } from './obterArmazenamentoDeFotos'
import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'
import type { Prisma } from '@prisma/client'

async function autorizar(tx:Prisma.TransactionClient,ctx:TenantRequestContext,servicoId:string) {
 const user=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{papel:true,profissionalId:true}})
 if(!user || user.papel!=='gestor' || user.profissionalId!==null) throw new ForbiddenError()
 const servico=await tx.servico.findFirst({where:{id:servicoId,salonId:ctx.salonId,ativo:true},select:{id:true}})
 if(!servico) throw new NotFoundError('Serviço não encontrado')
}
export async function adicionarFoto(ctx:TenantRequestContext,servicoId:string,autorizacao:unknown,bytes:Uint8Array,storage:ArmazenamentoDeFotos=obterArmazenamentoDeFotos()) {
 validarEnvioFoto(autorizacao,bytes)
 let foto:Buffer
 try { foto=await sharp(bytes,{limitInputPixels:40000000}).rotate().resize(1280,1600,{fit:'cover'}).webp().toBuffer() } catch { throw new ValidationError('Imagem inválida') }
 const caminho=`salons/${ctx.salonId}/servicos/${servicoId}/${randomUUID()}.webp`
 await storage.gravar(caminho,foto)
 try {
  const item=await withSerializableTx(db,async tx=>{
   await autorizar(tx,ctx,servicoId)
   const ativas=await tx.servicoFoto.findMany({where:{salonId:ctx.salonId,servicoId,removidaEm:null},select:{ordem:true}})
   return tx.servicoFoto.create({data:{salonId:ctx.salonId,servicoId,caminho,ordem:proximaOrdem(ativas.map(x=>x.ordem)),autorizacaoDeclaradaPor:ctx.userId,autorizacaoEm:new Date()},select:{id:true,ordem:true}})
  })
  return {...item,url:await storage.url(caminho)}
 } catch(e) { await storage.remover(caminho); throw e }
}
export async function removerFoto(ctx:TenantRequestContext,servicoId:string,fotoId:string) {
 return withSerializableTx(db,async tx=>{
  await autorizar(tx,ctx,servicoId)
  const foto=await tx.servicoFoto.findUnique({where:{id:fotoId},select:{id:true,salonId:true,servicoId:true,removidaEm:true}})
  if(!foto || foto.removidaEm) throw new NotFoundError('Foto não encontrada')
  if(foto.salonId!==ctx.salonId) throw new ForbiddenError()
  if(foto.servicoId!==servicoId) throw new NotFoundError('Foto não encontrada')
  await tx.servicoFoto.update({where:{id:foto.id},data:{removidaEm:new Date()}})
  return {ok:true}
 })
}
export async function reordenarFotos(ctx:TenantRequestContext,servicoId:string,ordem:unknown) {
 return withSerializableTx(db,async tx=>{
  await autorizar(tx,ctx,servicoId)
  const ativas=await tx.servicoFoto.findMany({where:{salonId:ctx.salonId,servicoId,removidaEm:null},select:{id:true}})
  const ids=validarOrdemFotos(ordem,ativas.map(f=>f.id))
  for(const [i,id] of ids.entries()) await tx.servicoFoto.update({where:{id},data:{ordem:-i-1}})
  for(const [i,id] of ids.entries()) await tx.servicoFoto.update({where:{id},data:{ordem:i+1}})
  return {ordem:ids}
 })
}
export async function definirHabilitacoes(ctx:TenantRequestContext,profissionalId:string,ids:string[]) {
 return withSerializableTx(db,async tx=>{
  const user=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{papel:true,profissionalId:true}})
  if(!user || user.papel!=='gestor' || user.profissionalId!==null) throw new ForbiddenError()
  const p=await tx.profissional.findFirst({where:{id:profissionalId,salonId:ctx.salonId,ativo:true},select:{id:true}})
  if(!p) throw new NotFoundError('Profissional não encontrada')
  const servicos=await tx.servico.findMany({where:{id:{in:ids},salonId:ctx.salonId,ativo:true},select:{id:true}})
  if(servicos.length!==ids.length) throw new NotFoundError('Serviço não encontrado')
  await tx.profissionalServico.deleteMany({where:{salonId:ctx.salonId,profissionalId}})
  if(ids.length) await tx.profissionalServico.createMany({data:ids.map(servicoId=>({salonId:ctx.salonId,profissionalId,servicoId}))})
  return {servicoIds:ids}
 })
}
