import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { ForbiddenError, NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { validarEscalaNoSalao, type validarEscala } from '../application/escala'
export async function lerEscala(ctx:TenantRequestContext,profissionalId:string) {
 const p=await db.profissional.findFirst({where:{id:profissionalId,salonId:ctx.salonId,ativo:true},select:{id:true}})
 if(!p) throw new NotFoundError('Profissional não encontrada')
 return {dias:await db.escalaProfissional.findMany({where:{salonId:ctx.salonId,profissionalId},select:{diaSemana:true,abreMin:true,fechaMin:true},orderBy:{diaSemana:'asc'}})}
}
export async function salvarEscala(ctx:TenantRequestContext,profissionalId:string,dias:ReturnType<typeof validarEscala>) {
 return withSerializableTx(db, tx => salvarEscalaNaTransacao(tx, ctx, profissionalId, dias))
}

export async function salvarEscalaNaTransacao(tx: Prisma.TransactionClient, ctx: TenantRequestContext, profissionalId: string, dias: ReturnType<typeof validarEscala>) {
  const user=await tx.usuario.findUnique({where:{id:ctx.userId,salonId:ctx.salonId},select:{papel:true,profissionalId:true}})
  if(!user || user.papel!=='gestor' || user.profissionalId!==null) throw new ForbiddenError()
  const p=await tx.profissional.findFirst({where:{id:profissionalId,salonId:ctx.salonId,ativo:true},select:{id:true}})
  if(!p) throw new NotFoundError('Profissional não encontrada')
  const salon=await tx.salon.findUniqueOrThrow({where:{id:ctx.salonId}}),horarios=await tx.horarioFuncionamento.findMany({where:{salonId:ctx.salonId}})
  validarEscalaNoSalao(dias,horarios,salon)
  const antes=await tx.escalaProfissional.findMany({where:{salonId:ctx.salonId,profissionalId},select:{diaSemana:true,abreMin:true,fechaMin:true},orderBy:{diaSemana:'asc'}})
  await tx.escalaProfissional.deleteMany({where:{salonId:ctx.salonId,profissionalId}})
  if(dias.length) await tx.escalaProfissional.createMany({data:dias.map(d=>({...d,salonId:ctx.salonId,profissionalId}))})
  await tx.configuracaoHistorico.create({data:{salonId:ctx.salonId,usuarioId:ctx.userId,secao:'escala',antes:{profissionalId,dias:antes},depois:{profissionalId,dias}}})
  return {dias}
}
