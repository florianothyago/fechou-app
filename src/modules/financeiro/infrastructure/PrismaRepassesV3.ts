import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { RepassesRepo } from '../application/use-cases/RepassesV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
import { proximoVencimentoRepasse } from '../application/queries/proximo-repasse'
export class PrismaRepassesV3 implements RepassesRepo{
 salvar:RepassesRepo['salvar']=async(ctx,id,regra)=>withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salonId=ctx.salonId
  if(!await tx.profissional.findFirst({where:{id,salonId,ativo:true},select:{id:true}}))throw new NotFoundError('Profissional não encontrada')
  const old=await tx.regraRepasse.findFirst({where:{salonId,profissionalId:id}})
  await tx.regraRepasse.upsert({where:{profissionalId:id,salonId},create:{salonId,profissionalId:id,...regra},update:regra})
  await tx.configuracaoHistorico.create({data:{salonId,usuarioId:ctx.userId,secao:'dinheiro',antes:old?{profissionalId:id,frequencia:old.frequencia,diaSemana:old.diaSemana,hora:old.hora,diasMes:old.diasMes}: {},depois:{profissionalId:id,...regra}}})
  return regra
 })
 listar:RepassesRepo['listar']=async ctx=>withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salonId=ctx.salonId,s=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true}})
  if(!s)throw new NotFoundError()
  const rows=await tx.profissional.findMany({where:{salonId,ativo:true},select:{id:true,nome:true,regraRepasse:true,saldoProfissional:{where:{salonId},select:{saldoAPagar:true}}},orderBy:{nome:'asc'}})
  return rows.map(p=>({profissional:{id:p.id,nome:p.nome},saldoAPagar:p.saldoProfissional[0]?.saldoAPagar??0,forma:'pix',regra:p.regraRepasse?{frequencia:p.regraRepasse.frequencia,diaSemana:p.regraRepasse.diaSemana,hora:p.regraRepasse.hora??'18:00',diasMes:p.regraRepasse.diasMes.length?p.regraRepasse.diasMes:p.regraRepasse.frequencia==='quinzenal'?[1,16]:p.regraRepasse.frequencia==='mensal'?[1]:[]}:null,proximoRepasse:p.regraRepasse?proximoVencimentoRepasse(p.regraRepasse,s.timeZone):null}))
 })
}
