import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ValidationError } from '@/shared/errors/domain-errors'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { dividirParcerias,janelaParcerias } from '../application/queries/parcerias-v3'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
export async function parcerias(ctx:TenantRequestContext,periodo:string,ref:string){
 requireRole(ctx,['gestor'])
 let janela:ReturnType<typeof janelaParcerias>;try{janela=janelaParcerias(periodo,ref)}catch{throw new ValidationError('Período ou data inválidos')}
 const start=new Date(janela.de+'T00:00:00Z'),end=new Date(Date.parse(janela.ate+'T00:00:00Z')+86400000)
 return withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const [payments,ledger]=await Promise.all([
   tx.pagamento.findMany({where:{agendamento:{salonId:ctx.salonId,status:'finalizado',profissional:{salonId:ctx.salonId},dataHora:{gte:start,lt:end}}},select:{valorServicos:true,valorGorjeta:true,valorTotal:true,agendamento:{select:{id:true,profissional:{select:{tipoVinculo:true}}}}}}),
   tx.ledger.findMany({where:{salonId:ctx.salonId,agendamento:{salonId:ctx.salonId,dataHora:{gte:start,lt:end}},OR:[{tipoMovimento:'comissao_profissional'},{tipoMovimento:'estorno'}]},select:{agendamentoId:true,valor:true,tipoMovimento:true,estornoDe:{select:{tipoMovimento:true}}}}),
  ])
  return {periodo:{...janela,basis:'appointment-civil' as const},...dividirParcerias(payments.map(p=>({id:p.agendamento.id,servicos:p.valorServicos,gorjeta:p.valorGorjeta,total:p.valorTotal,sublocada:p.agendamento.profissional.tipoVinculo==='sublocada'})),ledger.map(l=>({...l,original:l.estornoDe?.tipoMovimento??null})))}
 })
}
