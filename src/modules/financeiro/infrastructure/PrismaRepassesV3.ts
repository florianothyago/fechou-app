import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import type { RepassesRepo } from '../application/use-cases/RepassesV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
import { proximoVencimentoRepasse } from '../application/queries/proximo-repasse'
import { instantToCivilDate,toInstant,toIanaTimeZone } from '@/shared/civil-time'
import { centavos } from '../application/use-cases/CaixaV3'
import { origemSaldoFifo } from '../application/queries/origem-saldo'
import { aluguelPagoNoMes } from '../application/use-cases/AluguelV3'
export async function salvarRegraRepasseNaTransacao(
  tx: Prisma.TransactionClient,
  ctx: Parameters<RepassesRepo['salvar']>[0],
  id: string,
  regra: Parameters<RepassesRepo['salvar']>[2],
) {
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salonId=ctx.salonId
  if(!await tx.profissional.findFirst({where:{id,salonId,ativo:true},select:{id:true}}))throw new NotFoundError('Profissional não encontrada')
  const old=await tx.regraRepasse.findFirst({where:{salonId,profissionalId:id}})
  await tx.regraRepasse.upsert({where:{profissionalId:id,salonId},create:{salonId,profissionalId:id,...regra},update:regra})
  await tx.configuracaoHistorico.create({data:{salonId,usuarioId:ctx.userId,secao:'dinheiro',antes:old?{profissionalId:id,frequencia:old.frequencia,diaSemana:old.diaSemana,hora:old.hora,diasMes:old.diasMes}: {},depois:{profissionalId:id,...regra}}})
  return regra
}

export class PrismaRepassesV3 implements RepassesRepo{
 salvar:RepassesRepo['salvar']=(ctx,id,regra)=>withSerializableTx(db,tx=>salvarRegraRepasseNaTransacao(tx,ctx,id,regra))
 listar:RepassesRepo['listar']=async ctx=>withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salonId=ctx.salonId,s=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true}})
  if(!s)throw new NotFoundError()
  const rows=await tx.profissional.findMany({where:{salonId,ativo:true},select:{id:true,nome:true,chavePix:true,tipoVinculo:true,aluguelMensal:true,regraRepasse:true,saldoProfissional:{where:{salonId},select:{saldoAPagar:true}}},orderBy:{nome:'asc'}})
  const now=new Date(),hoje=s.timeZone?instantToCivilDate(toInstant(now),toIanaTimeZone(s.timeZone)):now.toISOString().slice(0,10),mes=hoje.slice(0,7)
  const [ledger,alugueis]=await Promise.all([
   tx.ledger.findMany({where:{salonId,profissionalId:{in:rows.map(p=>p.id)},OR:[{tipoMovimento:{in:['comissao_profissional','pagamento_profissional']}},{tipoMovimento:'estorno',estornoDe:{tipoMovimento:{in:['comissao_profissional','pagamento_profissional']}}}]},include:{estorno:true,estornoDe:true,agendamento:{select:{dataHora:true,profissionalId:true,pagamentos:{select:{valorGorjeta:true}}}}},orderBy:[{createdAt:'asc'},{id:'asc'}]}),
   tx.recebimentoAluguel.findMany({where:{salonId,mes,profissionalId:{in:rows.map(p=>p.id)}}}),
  ])
  return rows.map(p=>{
   const lancamentos=ledger.filter(l=>l.profissionalId===p.id),ultimo=[...lancamentos].reverse().find(l=>l.tipoMovimento==='pagamento_profissional'&&!l.estorno)
   const creditos=origemSaldoFifo(lancamentos.map(l=>({id:l.id,tipo:l.tipoMovimento==='comissao_profissional'?'credito':l.tipoMovimento==='pagamento_profissional'?'repasse':l.estornoDe?.tipoMovimento==='comissao_profissional'?'estorno_credito':'estorno_repasse',centavos:Math.abs(centavos(l.valor)),agendamentoId:l.agendamentoId??undefined,estornoDeId:l.estornoDeId??undefined,em:(l.agendamento?.dataHora??l.createdAt).toISOString()})))
   const hojeIds=new Set(creditos.filter(c=>lancamentos.some(l=>l.agendamentoId===c.agendamentoId&&l.agendamento?.dataHora.toISOString().slice(0,10)===hoje)).map(c=>c.agendamentoId))
   const contemGorjeta=creditos.some(c=>lancamentos.some(l=>l.agendamentoId===c.agendamentoId&&l.agendamento?.profissionalId===p.id&&l.agendamento.pagamentos.some(pg=>pg.valorGorjeta>0)))
   const totalIds=new Set(creditos.map(c=>c.agendamentoId)).size
   const origemSaldo=totalIds?`${hojeIds.size} atendimento${hojeIds.size===1?'':'s'} de hoje${totalIds>hojeIds.size?` + ${totalIds-hojeIds.size} anterior${totalIds-hojeIds.size===1?'':'es'}`:''}${contemGorjeta?' + gorjetas':''}`:''
   return {profissional:{id:p.id,nome:p.nome},chavePix:p.chavePix,saldoAPagar:p.saldoProfissional[0]?.saldoAPagar??0,forma:'pix',ultimoRepasse:ultimo?{em:ultimo.createdAt.toISOString(),valor:Math.abs(ultimo.valor)}:null,origemSaldo,aluguel:p.tipoVinculo==='sublocada'?{valor:p.aluguelMensal,pagoNoMes:aluguelPagoNoMes(centavos(p.aluguelMensal),alugueis.filter(x=>x.profissionalId===p.id))}:null,regra:p.regraRepasse?{frequencia:p.regraRepasse.frequencia,diaSemana:p.regraRepasse.diaSemana,hora:p.regraRepasse.hora??'18:00',diasMes:p.regraRepasse.diasMes.length?p.regraRepasse.diasMes:p.regraRepasse.frequencia==='quinzenal'?[1,16]:p.regraRepasse.frequencia==='mensal'?[1]:[]}:null,proximoRepasse:p.regraRepasse?proximoVencimentoRepasse(p.regraRepasse,s.timeZone):null}
  })
 })
}
