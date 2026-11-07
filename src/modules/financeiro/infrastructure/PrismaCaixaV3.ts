import { createHash } from 'node:crypto'
import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { NotFoundError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { appendEvents, canonicalJSON } from '@/shared/events/transactional-outbox'
import type { Prisma } from '@prisma/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { boundsCaixa,centavos,diaCaixa,reais,type CaixaRepo,type CaixaTx,type CaixaDia } from '../application/use-cases/CaixaV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
export class PrismaCaixaV3 implements CaixaRepo {
 run<T>(ctx:TenantRequestContext,fn:(port:CaixaTx)=>Promise<T>):Promise<T>{
  return withSerializableTx(db,async tx=>{
   assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
   return fn(this.port(ctx,tx))
  })
 }
 private port(ctx:TenantRequestContext,tx:Prisma.TransactionClient):CaixaTx{
  const salonId=ctx.salonId
  return {
   ajustar:async(data,forma,valorCentavos,motivo)=>{
    const c=await tx.fechamentoCaixa.findUniqueOrThrow({where:{salonId_data:{salonId,data:new Date(data+'T00:00Z')}}})
    return tx.ajusteCaixa.create({data:{salonId,fechamentoCaixaId:c.id,forma,valorCentavos,motivo,criadoPorUsuarioId:ctx.userId},select:{id:true}})
   },
   listarAjustes:async data=>tx.ajusteCaixa.findMany({where:{salonId,fechamentoCaixa:{salonId,data:new Date(data+'T00:00Z')}},select:{id:true,forma:true,valorCentavos:true,motivo:true,criadoPorUsuarioId:true,criadoEm:true},orderBy:[{criadoEm:'asc'},{id:'asc'}]}),
   carregar:async data=>{
    const salao=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true,trocoInicialCentavos:true}})
    if(!salao)throw new NotFoundError('Salão não encontrado')
    const date=new Date(data+'T00:00:00Z'),prev=new Date(date.getTime()-86400000).toISOString().slice(0,10),{start}=boundsCaixa(prev,salao.timeZone),{end}=boundsCaixa(data,salao.timeZone)
    const [closed,closings,payments,expenses,payouts,open,alugueis]=await Promise.all([
     tx.fechamentoCaixa.findUnique({where:{salonId_data:{salonId,data:date}}}),
     tx.fechamentoCaixa.findMany({where:{salonId,data:{gte:new Date(prev+'T00:00:00Z'),lte:date}}}),
     tx.pagamento.findMany({where:{dataPagamento:{gte:start,lt:end},agendamento:{salonId,cliente:{salonId},servico:{salonId},profissional:{salonId}}},select:{id:true,formaPagamento:true,valorTotal:true,valorGorjeta:true,dataPagamento:true,agendamento:{select:{cliente:{select:{id:true,nome:true}},servico:{select:{id:true,nome:true}},profissional:{select:{id:true,nome:true}}}}}}),
     tx.despesa.findMany({where:{salonId,OR:[{caixaData:data},{caixaData:null,pagaEm:date}]}}),
     tx.ledger.findMany({where:{salonId,createdAt:{gte:start,lt:end},OR:[{tipoMovimento:'pagamento_profissional'},{tipoMovimento:'estorno',estornoDe:{tipoMovimento:'pagamento_profissional'}}]},select:{valor:true,createdAt:true}}),
     tx.agendamento.findMany({where:{salonId,cliente:{salonId},servico:{salonId},profissional:{salonId},dataHora:{gte:date,lt:new Date(date.getTime()+86400000)},status:{in:['agendado','confirmado','em_atendimento','em_andamento']}},select:{id:true,dataHora:true,cliente:{select:{id:true,nome:true}},profissional:{select:{id:true,nome:true}},servico:{select:{id:true,nome:true,precoBase:true}},adicionais:{select:{adicional:{select:{preco:true}}}}}}),
     tx.recebimentoAluguel.findMany({where:{salonId,em:{gte:start,lt:end}},select:{id:true,forma:true,valorCentavos:true,em:true}}),
    ])
    const cutoffs=closings.map(c=>({data:c.data.toISOString().slice(0,10),fechadoEm:c.fechadoEm??c.createdAt}))
    const selected=payments.filter(p=>diaCaixa(p.dataPagamento,salao.timeZone,cutoffs)===data)
    return {snapshot:closed?.snapshot as unknown as CaixaDia|null,fechado:!!closed,legadoTotal:closed?reais(closed.totalCentavos):undefined,timeZone:salao.timeZone,dados:{trocoInicial:reais(salao.trocoInicialCentavos),entradas:[...selected.map(p=>({id:p.id,forma:p.formaPagamento.toLowerCase(),valor:p.valorTotal,ocorridoEm:p.dataPagamento,gorjeta:p.valorGorjeta,...p.agendamento})),...alugueis.filter(a=>diaCaixa(a.em,salao.timeZone,cutoffs)===data).map(a=>({id:`aluguel:${a.id}`,tipo:'aluguel' as const,forma:a.forma,valor:reais(a.valorCentavos),ocorridoEm:a.em}))],despesasDia:expenses.map(e=>({id:e.id,descricao:e.descricao,origem:e.origem,valor:reais(e.valorCentavos)})),despesasGaveta:reais(expenses.filter(e=>e.origem==='gaveta').filter(e=>e.caixaData===data||!e.caixaData&&e.pagaEm?.toISOString().startsWith(data)).reduce((s,e)=>s+e.valorCentavos,0)),repasses:reais(-payouts.filter(p=>diaCaixa(p.createdAt,salao.timeZone,cutoffs)===data).reduce((s,p)=>s+centavos(p.valor),0)),comandasAbertas:open.map(a=>({agendamentoId:a.id,cliente:a.cliente,profissional:a.profissional,servico:{id:a.servico.id,nome:a.servico.nome},horario:a.dataHora.toISOString().slice(0,16),valorPrevisto:a.servico.precoBase+a.adicionais.reduce((s,x)=>s+x.adicional.preco,0)})),tardios:selected.filter(p=>(salao.timeZone?new Intl.DateTimeFormat('en-CA',{timeZone:salao.timeZone}).format(p.dataPagamento):p.dataPagamento.toISOString().slice(0,10))!==data).map(p=>({pagamentoId:p.id,valor:p.valorTotal,forma:p.formaPagamento.toLowerCase(),ocorridoEm:p.dataPagamento.toISOString()}))}}
   },
   gravar:async(data,dia,formas,now)=>{
    const user=await tx.usuario.findUniqueOrThrow({where:{id:ctx.userId,salonId},select:{id:true,nome:true}})
    const c=await tx.fechamentoCaixa.create({data:{salonId,data:new Date(data+'T00:00:00Z'),totalCentavos:dia.entradas.reduce((s,x)=>s+centavos(x.valor),0),trocoInicial:centavos(dia.trocoInicial),despesasGaveta:centavos(dia.despesasGaveta),comandasAbertas:dia.comandasAbertas,fechadoPor:ctx.userId,fechadoEm:now,formas:{create:formas.map(f=>({salonId,forma:f.forma,esperado:centavos(f.esperado),informado:centavos(f.informado),diferenca:centavos(f.diferenca),motivo:f.motivo}))}}})
    return {id:c.id,usuario:user}
   },
   salvarSnapshot:async(id,dia)=>{await tx.fechamentoCaixa.update({where:{id,salonId},data:{snapshot:dia as unknown as Prisma.InputJsonValue}})},
   // Reconhecimento interno na mesma transação do snapshot; não acrescenta replay HTTP.
   publicar:async(id,data,temDiferenca,now)=>{await tx.idempotentOperation.create({data:{salonId,actorId:ctx.userId,operationScope:'caixa:fechar',operationId:id,requestFingerprint:createHash('sha256').update(canonicalJSON({fechamentoCaixaId:id,data,temDiferenca})).digest('hex'),result:{version:1,fechamentoCaixaId:id}}});await appendEvents(tx,{salonId,actorId:ctx.userId},'caixa:fechar',id,[{eventType:'caixa.fechado',schemaVersion:1,salonId,aggregateType:'FechamentoCaixa',aggregateId:id,occurredAt:now,payload:{salonId,fechamentoCaixaId:id,data,temDiferenca}}])},
  }
 }
}
