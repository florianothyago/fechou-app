'use client'
import {useEffect,useState} from 'react'
type Summary={faturamentoBruto:number;lucroSalao:number;quantidadeAtendimentos:number;mes:{faturamentoBruto:number;quantidadeAtendimentos:number}}
function isSummary(value:unknown):value is Summary{
 if(!value||typeof value!=='object')return false
 const item=value as Partial<Summary>
 return typeof item.faturamentoBruto==='number'&&typeof item.lucroSalao==='number'&&typeof item.quantidadeAtendimentos==='number'&&!!item.mes&&typeof item.mes.faturamentoBruto==='number'&&typeof item.mes.quantidadeAtendimentos==='number'
}
const format=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
export function FinancialOverview(){
 const [summary,setSummary]=useState<Summary|null>(null),[error,setError]=useState('')
 const load=async()=>{setError('');try{const response=await fetch('/api/resumo');if(!response.ok)throw new Error('Não foi possível carregar o resumo financeiro');const data:unknown=await response.json();if(!isSummary(data))throw new Error('Resumo financeiro indisponível ou em formato inválido');setSummary(data)}catch(e){setError((e as Error).message)}}
 useEffect(()=>{const timer=setTimeout(()=>void load(),0);return()=>clearTimeout(timer)},[])
 return <section aria-label="Resumo financeiro do dia e mês" className="rounded-2xl border border-border bg-card text-card-foreground p-4 my-4">
  <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Financeiro do dia e do mês</h2><button type="button" onClick={load} className="text-sm underline">Atualizar resumo</button></div>
  {error?<p role="alert">{error}</p>:summary?<dl className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
   {[['Faturamento do dia',format(summary.faturamentoBruto)],['Resultado do salão no dia',format(summary.lucroSalao)],['Faturamento do mês',format(summary.mes.faturamentoBruto)],['Atendimentos do mês',String(summary.mes.quantidadeAtendimentos)]].map(([label,value])=><div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}
  </dl>:<p role="status" className="mt-3">Carregando resumo…</p>}
 </section>
}
