import { toCivilDate } from '@/shared/civil-time'
export function apropriarPorDias(inicio:string,fim:string,mensal:Record<string,number>){
 toCivilDate(inicio);toCivilDate(fim)
 if(inicio>fim)throw new Error('Intervalo inválido')
 const contagem:Record<string,number>={}
 for(let n=Date.parse(inicio+'T00:00:00Z'),end=Date.parse(fim+'T00:00:00Z');n<=end;n+=86400000){const mes=new Date(n).toISOString().slice(0,7);contagem[mes]=(contagem[mes]??0)+1}
 return Math.round(Object.entries(contagem).reduce((s,[mes,dias])=>{const [y,m]=mes.split('-').map(Number),total=new Date(Date.UTC(y,m,0)).getUTCDate();return s+(mensal[mes]??0)*dias/total},0))
}
export function janelaVisao(periodo:string,ref:string){
 toCivilDate(ref);const date=new Date(ref+'T00:00:00Z'),y=date.getUTCFullYear(),m=date.getUTCMonth(),format=(d:Date)=>d.toISOString().slice(0,10)
 if(periodo==='semana'){const de=new Date(date.getTime()-((date.getUTCDay()+6)%7)*86400000),ate=new Date(de.getTime()+6*86400000);return {de:format(de),ate:format(ate),anteriorDe:format(new Date(de.getTime()-7*86400000)),anteriorAte:format(new Date(de.getTime()-86400000))}}
 if(periodo==='mes')return {de:format(new Date(Date.UTC(y,m,1))),ate:format(new Date(Date.UTC(y,m+1,0))),anteriorDe:format(new Date(Date.UTC(y,m-1,1))),anteriorAte:format(new Date(Date.UTC(y,m,0)))}
 if(periodo==='ano')return {de:`${y}-01-01`,ate:`${y}-12-31`,anteriorDe:`${y-1}-01-01`,anteriorAte:`${y-1}-12-31`}
 throw new Error('Período inválido')
}
export function acumuladoPrevisto(dias:string[],uteis:string[],hoje:string,receitas:Record<string,number>){
 let atual=0,projetado=0;const n=uteis.filter(d=>d<=hoje).length
 const total=dias.filter(d=>d<=hoje).reduce((s,d)=>s+(receitas[d]??0),0),media=n?total/n:null
 return dias.map(data=>{if(data<=hoje){atual+=receitas[data]??0;projetado=atual;return {data,realizado:atual/100,previsto:null}}if(media!==null){if(uteis.includes(data))projetado+=media;return {data,realizado:null,previsto:Math.round(projetado)/100}}return {data,realizado:null,previsto:null}})
}
