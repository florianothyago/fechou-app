import { centavos, reais } from '../use-cases/CaixaV3'
import { janelaVisao } from './visao-geral'
import { toCivilDate } from '@/shared/civil-time'
export function janelaParcerias(periodo:string,ref:string){
 toCivilDate(ref)
 if(periodo==='dia')return {de:ref,ate:ref}
 if(periodo==='semana'||periodo==='mes'){const {de,ate}=janelaVisao(periodo,ref);return {de,ate}}
 throw new Error('Período inválido')
}
export function dividirParcerias(pagamentos:Array<{id:string;servicos:number;gorjeta:number;total:number;sublocada:boolean}>,lancamentos:Array<{agendamentoId:string|null;valor:number;tipoMovimento:string;original:string|null}>){
 let total=0,comissionadas=0,sublocadas=0
 for(const p of pagamentos){
  const entries=lancamentos.filter(l=>l.agendamentoId===p.id)
  const reversoes=entries.filter(l=>l.tipoMovimento==='estorno'&&(l.original==='receita'||l.original==='receita_sublocada'))
  const faturou=centavos(p.servicos)+reversoes.reduce((n,l)=>n+(p.total?centavos(l.valor*p.servicos/p.total):0),0)
  total+=faturou
  if(p.sublocada){sublocadas+=faturou;continue}
  const gorjeta=centavos(p.gorjeta)+reversoes.reduce((n,l)=>n+(p.total?centavos(l.valor*p.gorjeta/p.total):0),0)
  const creditos=-entries.filter(l=>l.tipoMovimento==='comissao_profissional'||(l.tipoMovimento==='estorno'&&l.original==='comissao_profissional')).reduce((n,l)=>n+centavos(l.valor),0)
  comissionadas+=creditos-gorjeta
 }
 return {faturamento:reais(total),salao:reais(total-comissionadas-sublocadas),comissionadas:reais(comissionadas),sublocadas:reais(sublocadas)}
}
