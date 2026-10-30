import { centavos,reais } from '../use-cases/CaixaV3'
import { validarMes } from '../use-cases/DespesasV3'
export type MesDados={pagamentos:{data:string;servicos:number;gorjeta:number}[];creditos:number;estornoReceita:number;estornoGorjeta:number;aluguel:number;despesas:{tipo:string;valorCentavos:number}[];repasses:number;saldo:number;estornosPorDia?:{data:string;valor:number}[]}
export function montarMes(mes:string,d:MesDados){
 validarMes(mes)
 const total=(key:'servicos'|'gorjeta')=>d.pagamentos.reduce((s,p)=>s+centavos(p[key]),0)
 const faturamento=total('servicos')+centavos(d.estornoReceita),gorjetas=total('gorjeta')+centavos(d.estornoGorjeta),comissoes=centavos(d.creditos)-gorjetas
 const fixa=d.despesas.filter(x=>x.tipo==='fixa').reduce((s,x)=>s+x.valorCentavos,0),variavel=d.despesas.filter(x=>x.tipo==='variavel').reduce((s,x)=>s+x.valorCentavos,0)
 const [y,m]=mes.split('-').map(Number),dias=new Date(Date.UTC(y,m,0)).getUTCDate()
 return {mes,basis:'appointment-civil' as const,faturamento:reais(faturamento),comissoes:reais(comissoes),gorjetas:reais(gorjetas),aluguelSublocadas:d.aluguel,despesas:{fixa:reais(fixa),variavel:reais(variavel)},resultado:reais(faturamento-comissoes+centavos(d.aluguel)-fixa-variavel),repassesPagos:d.repasses,saldoPendente:d.saldo,porDia:Array.from({length:dias},(_,i)=>{const data=`${mes}-${String(i+1).padStart(2,'0')}`;return {data,faturamento:reais(d.pagamentos.filter(p=>p.data===data).reduce((s,p)=>s+centavos(p.servicos),0)+(d.estornosPorDia??[]).filter(x=>x.data===data).reduce((s,x)=>s+centavos(x.valor),0))}})}
}
export function mesCSV(d:ReturnType<typeof montarMes>){
 const cell=(v:unknown)=>'"'+String(v).replace(/"/g,'""')+'"'
 const rows=[['mes','faturamento','comissoes','gorjetas','aluguelSublocadas','despesasFixas','despesasVariaveis','resultado','repassesPagos','saldoPendente'],[d.mes,d.faturamento,d.comissoes,d.gorjetas,d.aluguelSublocadas,d.despesas.fixa,d.despesas.variavel,d.resultado,d.repassesPagos,d.saldoPendente],[],['data','faturamento'],...d.porDia.map(x=>[x.data,x.faturamento])]
 return '\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')
}
