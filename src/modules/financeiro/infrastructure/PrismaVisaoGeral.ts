import { db } from '@/lib/db'
import { assertActiveIdentity } from '@/modules/identidade'
import { ocupacaoFinanceira } from '@/modules/agenda'
import { retention } from '@/modules/clientes'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { instantToCivilDate,toInstant,toIanaTimeZone } from '@/shared/civil-time'
import { NotFoundError,ValidationError } from '@/shared/errors/domain-errors'
import { requireRole,type TenantRequestContext } from '@/shared/http/tenant-context'
import { PrismaFinanceiroTx } from './PrismaFinanceiroTx'
import { consultarMesNaTransacao } from './PrismaMesV3'
import { acumuladoPrevisto,apropriarPorDias,janelaVisao } from '../application/queries/visao-geral'
import { centavos,reais } from '../application/use-cases/CaixaV3'

const add=(d:string,n:number)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
const days=(de:string,ate:string)=>{const r:string[]=[];for(let d=de;d<=ate;d=add(d,1))r.push(d);return r}
const pct=(a:number,b:number)=>b?Math.round((a-b)*10000/b)/100:null
const ocupacao=(x:{minutos:number;ocupados:number})=>x.minutos?Math.min(100,Math.round(x.ocupados*100/x.minutos)):0

export async function visaoGeral(ctx:TenantRequestContext,periodo:string,ref:string,now=new Date()){
 requireRole(ctx,['gestor'])
 let w:ReturnType<typeof janelaVisao>;try{w=janelaVisao(periodo,ref)}catch{throw new ValidationError('Período ou data inválidos')}
 const [currentOcc,previousOcc]=await Promise.all([ocupacaoFinanceira(ctx,w.de,w.ate),ocupacaoFinanceira(ctx,w.anteriorDe,w.anteriorAte)])
 return withSerializableTx(db,async tx=>{
  assertActiveIdentity(ctx,await new PrismaFinanceiroTx(tx,ctx).activeIdentity(ctx.userId))
  const salon=await tx.salon.findUnique({where:{id:ctx.salonId},select:{timeZone:true,cicloRetornoPadraoDias:true}});if(!salon)throw new NotFoundError()
  const today=salon.timeZone?instantToCivilDate(toInstant(now),toIanaTimeZone(salon.timeZone)):now.toISOString().slice(0,10)
  const meses=[...new Set(days(w.anteriorDe,w.ate).map(d=>d.slice(0,7)))],mesRows=await Promise.all(meses.map(m=>consultarMesNaTransacao(tx,ctx,m)))
  const monthly=Object.fromEntries(mesRows.map(m=>[m.mes,m])),daily=Object.fromEntries(mesRows.flatMap(m=>m.porDia.map(d=>[d.data,centavos(d.faturamento)])))
  const [pagamentos,ledger,clientes]=await Promise.all([
   tx.pagamento.findMany({where:{agendamento:{salonId:ctx.salonId,status:'finalizado',profissional:{salonId:ctx.salonId,geraFinanceiro:true},dataHora:{gte:new Date(w.anteriorDe+'T00:00Z'),lt:new Date(add(w.ate,1)+'T00:00Z')}}},select:{valorServicos:true,valorGorjeta:true,valorTotal:true,agendamento:{select:{id:true,dataHora:true,clienteId:true,servico:{select:{id:true,nome:true}},profissional:{select:{id:true,nome:true}}}}}}),
   tx.ledger.findMany({where:{salonId:ctx.salonId,agendamento:{salonId:ctx.salonId,dataHora:{gte:new Date(w.anteriorDe+'T00:00Z'),lt:new Date(add(w.ate,1)+'T00:00Z')}},OR:[{tipoMovimento:'comissao_profissional'},{tipoMovimento:'estorno'}]},select:{valor:true,tipoMovimento:true,agendamentoId:true,estornoDe:{select:{tipoMovimento:true}}}}),
   tx.cliente.findMany({where:{salonId:ctx.salonId,ativo:true,nome:{not:'Bloqueio de Horario'}},select:{id:true,telefone:true,optOutComunicacao:true,agendamentos:{where:{salonId:ctx.salonId},select:{dataHora:true,status:true}}}}),
  ])
  const sum=(de:string,ate:string)=>days(de,ate).reduce((s,d)=>s+(daily[d]??0),0)
  const selectPayments=(de:string,ate:string)=>pagamentos.filter(p=>{const d=p.agendamento.dataHora.toISOString().slice(0,10);return d>=de&&d<=ate})
  const subtotal=(de:string,ate:string)=>{
   const ps=selectPayments(de,ate),ids=new Set(ps.map(p=>p.agendamento.id)),entries=ledger.filter(l=>l.agendamentoId&&ids.has(l.agendamentoId))
   let tips=ps.reduce((s,p)=>s+centavos(p.valorGorjeta),0)
   for(const l of entries.filter(l=>l.tipoMovimento==='estorno'&&l.estornoDe?.tipoMovimento==='receita')){const p=ps.find(x=>x.agendamento.id===l.agendamentoId);if(!p||!p.valorTotal)throw new Error('Estorno sem pagamento correspondente');tips+=centavos(l.valor*p.valorGorjeta/p.valorTotal)}
   const credit=-entries.filter(l=>l.tipoMovimento==='comissao_profissional'||l.estornoDe?.tipoMovimento==='comissao_profissional').reduce((s,l)=>s+centavos(l.valor),0),comissao=credit-tips
   const parts=(f:(m:typeof mesRows[number])=>number)=>apropriarPorDias(de,ate,Object.fromEntries(meses.map(m=>[m,centavos(f(monthly[m]))])))
   const fixa=parts(m=>m.despesas.fixa),variavel=parts(m=>m.despesas.variavel),aluguel=parts(m=>m.aluguelSublocadas),faturamento=sum(de,ate)
   return {ps,faturamento,resultado:faturamento-comissao+aluguel-fixa-variavel,fixa,variavel}
  }
  const cur=subtotal(w.de,w.ate),prev=subtotal(w.anteriorDe,w.anteriorAte),atend=cur.ps.length,atendPrev=prev.ps.length,ticket=atend?Math.round(cur.faturamento/atend):0,ticketPrev=atendPrev?Math.round(prev.faturamento/atendPrev):0
  const serviceMap=new Map<string,{servico:{id:string;nome:string};faturamento:number;atendimentos:number}>(),profMap=new Map<string,{profissional:{id:string;nome:string};faturamento:number;atendimentos:number;ocupacaoPct:number}>()
  for(const p of cur.ps){const reversoes=ledger.filter(l=>l.agendamentoId===p.agendamento.id&&l.tipoMovimento==='estorno'&&l.estornoDe?.tipoMovimento==='receita');const value=centavos(p.valorServicos)+reversoes.reduce((n,l)=>n+(p.valorTotal?centavos(l.valor*p.valorServicos/p.valorTotal):0),0)
   const s=serviceMap.get(p.agendamento.servico.id)??{servico:p.agendamento.servico,faturamento:0,atendimentos:0};s.faturamento+=value;s.atendimentos++;serviceMap.set(s.servico.id,s)
   const pr=p.agendamento.profissional,prof=profMap.get(pr.id)??{profissional:pr,faturamento:0,atendimentos:0,ocupacaoPct:ocupacao(currentOcc.profissionais.find(x=>x.id===pr.id)??{minutos:0,ocupados:0})};prof.faturamento+=value;prof.atendimentos++;profMap.set(pr.id,prof)
  }
  const visited=new Set(cur.ps.map(p=>p.agendamento.clienteId)),novas=clientes.filter(c=>visited.has(c.id)&&!c.agendamentos.some(a=>a.status==='finalizado'&&a.dataHora.toISOString().slice(0,10)<w.de)).length
  const sumidas=clientes.filter(c=>retention({ativo:true,optOutComunicacao:c.optOutComunicacao,telefone:c.telefone,datasVisitasFinalizadasUTC:c.agendamentos.filter(a=>a.status==='finalizado'&&a.dataHora.toISOString().slice(0,10)<=today).map(a=>a.dataHora),temAgendamentoFuturoAtivo:false,dataUltimoDisparoPromoOuReativacaoUTC:null,hojeUTC:new Date(today+'T00:00Z'),cicloDefaultSalaoDias:salon.cicloRetornoPadraoDias}).atrasadaParaRetorno).length
  const occ=ocupacao(currentOcc),occPrev=ocupacao(previousOcc)
  return {periodo:{de:w.de,ate:w.ate,basis:'appointment-civil' as const,timeZone:salon.timeZone},indicadores:{faturamento:reais(cur.faturamento),ticketMedio:reais(ticket),atendimentos:atend,ocupacaoPct:occ,resultado:reais(cur.resultado),variacaoPct:{faturamento:pct(cur.faturamento,prev.faturamento),ticketMedio:pct(ticket,ticketPrev),atendimentos:pct(atend,atendPrev),ocupacaoPct:pct(occ,occPrev)}},acumulado:acumuladoPrevisto(days(w.de,w.ate),currentOcc.diasUteis,today,daily),meta:null,servicos:[...serviceMap.values()].map(x=>({...x,faturamento:reais(x.faturamento)})).sort((a,b)=>b.faturamento-a.faturamento),profissionais:[...profMap.values()].map(x=>({...x,faturamento:reais(x.faturamento)})).sort((a,b)=>b.faturamento-a.faturamento),clientes:{novas,retorno:visited.size-novas,sumidas},ocupacaoPorHora:currentOcc.porHora.map(x=>({diaSemana:x.diaSemana,hora:x.hora,pct:ocupacao(x)})),despesasPorTipo:{fixa:reais(cur.fixa),variavel:reais(cur.variavel)}}
 })
}
