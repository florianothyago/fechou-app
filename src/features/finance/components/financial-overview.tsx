'use client'

import { useCallback, useEffect, useState } from 'react'
import { createFinanceReadController } from '../clients/finance-read-controller'
import { loadSummary } from '../clients/financial-client'
import type { FinancialSummary } from '../clients/financial-client'
import type { ReadState } from '@/features/shared/feedback/read-state'

const format = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const message = (state: ReadState<unknown>) => state.status === 'error' || state.status === 'stale'
  ? state.error.message || 'Não foi possível atualizar o resumo financeiro.' : ''

export function FinancialOverview() {
  const [state, setState] = useState<ReadState<FinancialSummary>>({ status: 'idle' })
  const [read] = useState(() => createFinanceReadController<FinancialSummary>(loadSummary, setState))
  const refresh = useCallback(() => read.refresh(), [read])
  useEffect(() => { void refresh(); return () => read.cancel() }, [read, refresh])
  const value = 'value' in state ? state.value : null
  return <section aria-label="Resumo financeiro do dia e mês" className="rounded-2xl border border-border bg-card text-card-foreground p-4 my-4">
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Financeiro do dia e do mês</h2><button type="button" onClick={() => void refresh()} className="text-sm underline">Atualizar resumo</button></div>
    {message(state) && <p role="alert" className="mt-3">{message(state)} {value && 'Os valores exibidos podem estar desatualizados.'}</p>}
    {value ? <dl className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">{[
      ['Faturamento do dia', format(value.faturamentoBruto)], ['Resultado do salão no dia', format(value.lucroSalao)],
      ['Faturamento do mês', format(value.mes.faturamentoBruto)], ['Atendimentos do mês', String(value.mes.quantidadeAtendimentos)],
    ].map(([label, amount]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{amount}</dd></div>)}</dl>
      : state.status === 'loading' || state.status === 'idle' ? <p role="status" className="mt-3">Carregando resumo…</p> : null}
    {state.status === 'refreshing' && <p role="status" className="text-xs mt-2">Atualizando…</p>}
  </section>
}
