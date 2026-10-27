'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, History, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import type { ReadState } from '@/features/shared/feedback/read-state'
import { createFinanceReadController, financeFetchers } from '../clients/finance-read-controller'
import type { FinanceBalances, FinancePeriod, FinancialHistory } from '../clients/finance-read-controller'
import { refreshBalancesAfterPayment } from '../clients/finance-read-controller'
import { RepasseControl } from './repasse-control'
import { FinancialOverview } from './financial-overview'

export type FinanceWorkspaceProps = {
  scope: CommandScope | null
  userName: string
  tema: string
  toggleTema: () => void
  isDay: boolean
  onOpenConfig: () => void
}
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const valueOf = <T,>(state: ReadState<T>): T | null => 'value' in state ? state.value : null
const errorOf = (state: ReadState<unknown>) => state.status === 'error' || state.status === 'stale'
  ? state.error.message || 'Não foi possível atualizar este bloco.' : ''

export function FinanceWorkspace(props: FinanceWorkspaceProps) {
  if (!props.scope) return <p role="alert" className="max-w-5xl mx-auto px-4 py-5">Não foi possível confirmar sua conta para acessar o financeiro.</p>
  return <FinanceWorkspaceContent key={`${props.scope.salonId}:${props.scope.userId}`} {...props} scope={props.scope} />
}

function FinanceWorkspaceContent({ scope, isDay }: FinanceWorkspaceProps & { scope: CommandScope }) {
  const [balances, setBalances] = useState<ReadState<FinanceBalances>>({ status: 'idle' })
  const [historySnapshot, setHistorySnapshot] = useState<{ period: FinancePeriod; state: ReadState<FinancialHistory> }>({ period: 'semana', state: { status: 'idle' } })
  const [period, setPeriod] = useState<FinancePeriod>('semana')
  const [balanceRead] = useState(() => createFinanceReadController(financeFetchers.balances, setBalances))
  const historyRead = useMemo(() => createFinanceReadController(
    (signal: AbortSignal) => financeFetchers.history(period, signal),
    (state: ReadState<FinancialHistory>) => setHistorySnapshot({ period, state }),
  ), [period])
  const refreshBalances = useCallback(() => balanceRead.refresh(), [balanceRead])
  const refreshAfterPayment = useCallback(() => refreshBalancesAfterPayment(balanceRead), [balanceRead])
  const refreshHistory = useCallback(() => historyRead.refresh(), [historyRead])
  useEffect(() => {
    void refreshBalances()
    return () => balanceRead.cancel()
  }, [balanceRead, refreshBalances])
  useEffect(() => {
    void refreshHistory()
    return () => historyRead.cancel()
  }, [historyRead, refreshHistory])

  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const primary = isDay ? 'text-gray-900' : 'text-white'
  const muted = isDay ? 'text-gray-500' : 'text-gray-400'
  const border = isDay ? 'border-gray-100' : 'border-white/5'
  const balance = valueOf(balances)
  const currentHistory = historySnapshot.period === period ? historySnapshot.state : { status: 'idle' as const }
  const historyValue = valueOf(currentHistory)
  const chart = historyValue?.series ?? []
  const max = Math.max(...chart.map(point => point.total), 1)
  return <div className="max-w-5xl mx-auto px-4 py-5 space-y-5">
    <FinancialOverview />
    <Card className={`border-0 shadow-sm ${cardBg}`}>
      <CardHeader className="pb-2 pt-4 px-4"><div className="flex items-center gap-2"><Wallet className="h-4 w-4 text-[#F28482]"/><CardTitle className={`text-sm font-semibold ${primary}`}>Saldos a Pagar</CardTitle></div><p className={`text-xs ${muted}`}>Comissões pendentes dos profissionais</p><p className={`text-[11px] ${muted}`}>Repasse parcial: ajuste o valor antes de pagar.</p></CardHeader>
      <CardContent className="px-4 pb-4">
        {errorOf(balances) && <p role="alert" className="text-sm mb-3">{errorOf(balances)} {balance && 'Os valores exibidos podem estar desatualizados.'} <button type="button" className="underline" onClick={() => void refreshBalances()}>Atualizar saldos</button></p>}
        {!balance ? balances.status === 'loading' || balances.status === 'idle' ? <p role="status">Carregando saldos…</p> : <p role="status">Saldos indisponíveis. Tente atualizar.</p> : balance.profissionais.length === 0 ? <div className="py-6 text-center"><Banknote className={`h-8 w-8 mx-auto mb-2 ${muted}`} /><p className={`text-sm ${muted}`}>Nenhum saldo pendente</p></div> : <div className="space-y-0">
          {balance.profissionais.map((item, index) => <div key={item.profissionalId}><div className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex-1 min-w-0 mr-3"><div className="flex items-center gap-2 mb-0.5"><span className={`text-sm font-medium truncate ${primary}`}>{item.nome}</span><Badge variant="secondary" className="text-[10px] px-1.5 py-0 border-0 shrink-0">{item.tipoVinculo}</Badge></div><span className={`text-xs ${muted}`}>Saldo acumulado</span></div><div className="flex flex-wrap items-center gap-3 w-full sm:w-auto"><span className="text-sm font-semibold tabular-nums">{money(item.saldoAPagar)}</span><RepasseControl item={item} scope={scope} onConfirmed={refreshAfterPayment} isDay={isDay} /></div></div>{index < balance.profissionais.length - 1 && <Separator className={border}/>}</div>)}
          <Separator className={`${border} my-1`}/><div className="flex items-center justify-between pt-3"><span className={`text-sm font-semibold ${primary}`}>Total a pagar</span><span className="text-base font-bold tabular-nums">{money(balance.totalGeral)}</span></div>
        </div>}
        {balances.status === 'refreshing' && <p role="status" className="text-xs mt-2">Atualizando saldos…</p>}
      </CardContent>
    </Card>
    <Card className={`border-0 shadow-sm ${cardBg}`}>
      <CardHeader className="pb-2 pt-4 px-4"><div className="flex items-center gap-2"><History className="h-4 w-4 text-[#F28482]"/><CardTitle className={`text-sm font-semibold ${primary}`}>Histórico</CardTitle></div><p className={`text-xs ${muted}`}>{period === 'semana' ? 'Últimos 7 dias' : period === 'mes' ? 'Últimos 30 dias' : 'Últimos 12 meses'}{historyValue && ` · ${historyValue.quantidade} atendimentos`}</p><div className="flex gap-2">{(['semana', 'mes', 'ano'] as const).map(item => <Button key={item} type="button" size="sm" variant={period === item ? 'default' : 'outline'} onClick={() => setPeriod(item)}>{item}</Button>)}</div></CardHeader>
      <CardContent className="px-4 pb-4 space-y-5">
        {errorOf(currentHistory) && <p role="alert">{errorOf(currentHistory)} {historyValue && 'Os dados exibidos podem estar desatualizados.'} <button type="button" className="underline" onClick={() => void refreshHistory()}>Atualizar histórico</button></p>}
        {!historyValue ? <p role="status">{currentHistory.status === 'loading' || currentHistory.status === 'idle' ? 'Carregando histórico…' : 'Histórico indisponível para este período.'}</p> : <>
          {currentHistory.status === 'refreshing' && <p role="status" className="text-xs">Atualizando histórico…</p>}
          {period === 'semana' && <div className="flex items-end gap-2 h-28 px-1">{chart.map(point => { const label = new Date(`${point.date}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', ''); return <div key={point.date} className="flex-1 flex flex-col items-center gap-1.5"><span className="text-[10px] font-medium tabular-nums">{point.total > 0 ? point.total.toFixed(0) : '0'}</span><div className="w-full rounded-md bg-gradient-to-t from-[#907AD6] to-[#B5838D]" style={{ height: `${Math.max(point.total / max * 100, 4)}%`, minHeight: point.total > 0 ? 8 : 4 }} /><span className={`text-[10px] capitalize ${muted}`}>{label}</span></div> })}</div>}
          <div className="flex items-center justify-between px-1 py-2 rounded-lg bg-[#907AD6]/5"><span className="text-xs">Total do período</span><span className="text-sm font-bold">{money(historyValue.total)}</span></div>
          {historyValue.itens.length === 0 ? <p className={`py-6 text-center text-sm ${muted}`}>Nenhum atendimento finalizado</p> : <div className="space-y-0 max-h-96 overflow-y-auto">{historyValue.itens.map((item, index) => <div key={item.id}><div className="py-3 flex items-start justify-between gap-2"><div className="min-w-0"><p className={`text-sm font-medium truncate ${primary}`}>{item.cliente}</p><p className={`text-xs truncate ${muted}`}>{item.servico} · {item.profissional}</p><p className="text-[11px]">{item.data} · {item.horario}</p></div><div className="text-right shrink-0"><p className={`text-sm font-semibold ${primary}`}>{money(item.valor)}</p><Badge variant="secondary" className="text-[10px] px-1.5 py-0 border-0 mt-0.5">{item.formaLabel}</Badge></div></div>{index < historyValue.itens.length - 1 && <Separator className={border}/>}</div>)}</div>}
        </>}
      </CardContent>
    </Card>
  </div>
}
