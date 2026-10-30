import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ConflictError,NotFoundError } from '@/shared/errors/domain-errors'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { montarMes } from '../application/queries/mes-v3'
import { boundsCaixa,centavos,reais } from '../application/use-cases/CaixaV3'
import { validarMes } from '../application/use-cases/DespesasV3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
export async function consultarMes(ctx:TenantRequestContext,mes:string){
 requireRole(ctx,['gestor']);validarMes(mes)
 return withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salonId=ctx.salonId,s=await tx.salon.findUnique({where:{id:salonId},select:{timeZone:true}})
  if(!s)throw new NotFoundError('Salão não encontrado')
  const [year,month]=mes.split('-').map(Number),start=new Date(Date.UTC(year,month-1,1)),end=new Date(Date.UTC(year,month,1))
  const cashStart=boundsCaixa(start.toISOString().slice(0,10),s.timeZone).start,cashEnd=boundsCaixa(end.toISOString().slice(0,10),s.timeZone).start
  const [payments,ledger,expenses,rents,payouts,balances,legacy]=await Promise.all([
   tx.pagamento.findMany({where:{agendamento:{salonId,status:'finalizado',profissional:{salonId,geraFinanceiro:true},dataHora:{gte:start,lt:end}}},select:{valorServicos:true,valorGorjeta:true,valorTotal:true,agendamento:{select:{id:true,dataHora:true}}}}),
   tx.ledger.findMany({where:{salonId,agendamento:{salonId,dataHora:{gte:start,lt:end}},OR:[{tipoMovimento:'comissao_profissional'},{tipoMovimento:'estorno'}]},select:{valor:true,tipoMovimento:true,agendamentoId:true,estornoDe:{select:{tipoMovimento:true}}}}),
   tx.despesa.findMany({where:{salonId,competencia:mes},select:{tipo:true,valorCentavos:true}}),
   tx.profissional.findMany({where:{salonId,ativo:true,tipoVinculo:'sublocada'},select:{aluguelMensal:true}}),
   tx.ledger.findMany({where:{salonId,createdAt:{gte:cashStart,lt:cashEnd},OR:[{tipoMovimento:'pagamento_profissional'},{tipoMovimento:'estorno',estornoDe:{tipoMovimento:'pagamento_profissional'}}]},select:{valor:true}}),
   tx.saldoProfissional.findMany({where:{salonId},select:{saldoAPagar:true}}),
   tx.ledger.findMany({where:{salonId,createdAt:{gte:cashStart,lt:cashEnd},OR:[{tipoMovimento:'despesa'},{tipoMovimento:'estorno',estornoDe:{tipoMovimento:'despesa'}}]},select:{valor:true}}),
  ])
  if(legacy.reduce((n,r)=>n+centavos(r.valor),0)!==0)throw new ConflictError('Despesas legadas sem tipo/competência cadastrados','DESPESAS_LEGADAS_SEM_TIPO')
  let estornoReceita=0,estornoGorjeta=0;const estornosPorDia:{data:string;valor:number}[]=[]
  for(const row of ledger.filter(r=>r.tipoMovimento==='estorno'&&r.estornoDe?.tipoMovimento==='receita')){
   const p=payments.find(p=>p.agendamento.id===row.agendamentoId)
   if(!p||!p.valorTotal)throw new ConflictError('Estorno sem pagamento correspondente')
   estornosPorDia.push({data:p.agendamento.dataHora.toISOString().slice(0,10),valor:reais(centavos(row.valor*p.valorServicos/p.valorTotal))});estornoReceita+=centavos(row.valor*p.valorServicos/p.valorTotal);estornoGorjeta+=centavos(row.valor*p.valorGorjeta/p.valorTotal)
  }
  return montarMes(mes,{estornosPorDia,pagamentos:payments.map(p=>({data:p.agendamento.dataHora.toISOString().slice(0,10),servicos:p.valorServicos,gorjeta:p.valorGorjeta})),creditos:reais(-ledger.filter(r=>r.tipoMovimento==='comissao_profissional'||r.estornoDe?.tipoMovimento==='comissao_profissional').reduce((n,r)=>n+centavos(r.valor),0)),estornoReceita:reais(estornoReceita),estornoGorjeta:reais(estornoGorjeta),aluguel:reais(rents.reduce((n,r)=>n+centavos(r.aluguelMensal),0)),despesas:expenses,repasses:reais(-payouts.reduce((n,r)=>n+centavos(r.valor),0)),saldo:reais(balances.reduce((n,r)=>n+centavos(r.saldoAPagar),0))})
 })
}
