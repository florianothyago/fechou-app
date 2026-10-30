type Lancamento={id:string;tipo:string;centavos:number;agendamentoId?:string;estornoDeId?:string;em:string}
export function origemSaldoFifo(itens:readonly Lancamento[]){
 const creditos=itens.filter(i=>i.tipo==='credito'&&i.agendamentoId).sort((a,b)=>a.em.localeCompare(b.em)||a.id.localeCompare(b.id)).map(i=>({agendamentoId:i.agendamentoId!,centavos:Math.max(0,i.centavos-itens.filter(e=>e.tipo==='estorno_credito'&&e.estornoDeId===i.id).reduce((s,e)=>s+e.centavos,0))}))
 let abatido=Math.max(0,itens.reduce((s,i)=>s+(i.tipo==='repasse'?i.centavos:i.tipo==='estorno_repasse'?-i.centavos:0),0))
 for(const c of creditos){const valor=Math.min(c.centavos,abatido);c.centavos-=valor;abatido-=valor}
 return creditos.filter(c=>c.centavos>0)
}
