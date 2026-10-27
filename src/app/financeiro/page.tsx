'use client'

import {FinancialOverview} from '@/components/financial-overview'
import { useEffect, useState, useCallback, useRef } from 'react'
import { Coins, Sun, Moon, Loader2, Wallet, History, Banknote } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'
import { RepasseControl } from '@/features/finance/components/repasse-control'
import { loadBalances, loadHistory } from '@/features/finance/clients/financial-client'
import type { FinancialHistory } from '@/features/finance/clients/financial-client'

// --- Types ---
interface SaldoItem {
  profissionalId: string
  nome: string
  tipoVinculo: string
  geraFinanceiro: boolean
  saldoAPagar: number
}

interface HistoricoItem {
  id: string
  data: string
  horario: string
  cliente: string
  profissional: string
  servico: string
  valor: number
  formaPagamento: string
  formaLabel: string
}


function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function FinanceiroPage() {
  const session = useSession()
  if (session.loading) return <main className="p-6" role="status">Verificando sua conta…</main>
  if (!session.scope) return <main className="p-6 space-y-3">
    <p role="alert">{session.error?.message ?? 'Não foi possível confirmar sua conta para acessar o financeiro.'}</p>
    <button type="button" className="underline" onClick={() => void session.reload()}>Tentar novamente</button>
    <a className="block underline" href="/login">Entrar na conta</a>
  </main>
  return <FinanceiroWorkspace key={`${session.scope.salonId}:${session.scope.userId}`} session={session} />
}

function FinanceiroWorkspace({ session }: { session: ReturnType<typeof useSession> }) {
  const { tema, toggleTema, isDay } = useTema()
  const { userName, scope, error: sessionError } = session
  const [loading, setLoading] = useState(true)
  const [saldos, setSaldos] = useState<SaldoItem[]>([])
  const [totalGeral, setTotalGeral] = useState(0)
  const [historico, setHistorico] = useState<HistoricoItem[]>([])
  const [historicoTotal, setHistoricoTotal] = useState(0)
  const [historicoQtd, setHistoricoQtd] = useState(0)
  const [filtroAtivo, setFiltroAtivo] = useState<'semana' | 'mes' | 'ano'>('semana')
  const [configOpen, setConfigOpen] = useState(false)
  const [balancesError, setBalancesError] = useState<string | null>(null)
  const [balancesLoaded, setBalancesLoaded] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyResult, setHistoryResult] = useState<FinancialHistory | null>(null)
  const [historyPeriod, setHistoryPeriod] = useState<string | null>(null)
  const historyRequest = useRef(0)

  const fetchSaldos = useCallback(async () => {
    try {
      const data = await loadBalances()
      setSaldos(data.profissionais)
      setTotalGeral(data.totalGeral)
      setBalancesLoaded(true)
      setBalancesError(null)
    } catch (error) {
      setBalancesError('Não foi possível atualizar os saldos. Os valores anteriores podem estar desatualizados.')
      throw error
    }
  }, [])

  const fetchHistorico = useCallback(async () => {
    const id = ++historyRequest.current
    try {
      const data = await loadHistory(filtroAtivo)
      if (id !== historyRequest.current) return
      setHistorico(data.itens)
      setHistoricoTotal(data.total)
      setHistoricoQtd(data.quantidade)
      setHistoryResult(data)
      setHistoryPeriod(filtroAtivo)
      setHistoryError(null)
    } catch (error) {
      if (id === historyRequest.current) setHistoryError('Não foi possível atualizar o histórico deste período.')
      throw error
    }
  }, [filtroAtivo])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void Promise.allSettled([fetchSaldos(), fetchHistorico()]).then(() => { if (active) setLoading(false) })
    })
    return () => { active = false; historyRequest.current++ }
  }, [fetchSaldos, fetchHistorico])

  // --- Derived ---
  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const textPrimary = isDay ? 'text-gray-900' : 'text-white'
  const textSecondary = isDay ? 'text-gray-500' : 'text-gray-400'
  const textMuted = isDay ? 'text-gray-400' : 'text-gray-500'
  const borderColor = isDay ? 'border-gray-100' : 'border-white/5'

  const historyVisible = historyResult !== null && historyPeriod === filtroAtivo
  const chartData = filtroAtivo === 'semana' && historyVisible ? historyResult.series.map(point => ({
    label: new Date(`${point.date}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', ''),
    value: point.total,
  })) : []

  const maxChartValue = Math.max(...chartData.map(d => d.value), 1)

  const VINCULO_COLORS: Record<string, string> = {
    comissionado: isDay ? 'bg-[#907AD6]/10 text-[#907AD6]' : 'bg-[#907AD6]/20 text-[#907AD6]',
    aluguel: isDay ? 'bg-emerald-50 text-emerald-600' : 'bg-emerald-900/30 text-emerald-400',
    fixo: isDay ? 'bg-amber-50 text-amber-600' : 'bg-amber-900/30 text-amber-400',
    estagiario: isDay ? 'bg-sky-50 text-sky-600' : 'bg-sky-900/30 text-sky-400',
  }

  const getVinculoClass = (vinculo: string) =>
    VINCULO_COLORS[vinculo.toLowerCase()] ?? (isDay ? 'bg-gray-100 text-gray-600' : 'bg-white/10 text-gray-400')

  const FORMA_COLORS: Record<string, string> = {
    pix: isDay ? 'bg-emerald-50 text-emerald-600' : 'bg-emerald-900/30 text-emerald-400',
    dinheiro: isDay ? 'bg-amber-50 text-amber-600' : 'bg-amber-900/30 text-amber-400',
    debito: isDay ? 'bg-sky-50 text-sky-600' : 'bg-sky-900/30 text-sky-400',
    credito_vista: isDay ? 'bg-violet-50 text-violet-600' : 'bg-violet-900/30 text-violet-400',
    credito_parcelado: isDay ? 'bg-rose-50 text-rose-600' : 'bg-rose-900/30 text-rose-400',
  }

  const getFormaClass = (forma: string) =>
    FORMA_COLORS[forma.toLowerCase()] ?? (isDay ? 'bg-gray-100 text-gray-600' : 'bg-white/10 text-gray-400')

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 backdrop-blur-md border-b transition-colors duration-500"
        style={{
          borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)',
          backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm" style={{ background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)' }}>
              <Coins className="h-4 w-4" />
            </div>
            <div>
              <h1 className={`text-lg font-bold leading-tight ${textPrimary}`}>Financeiro</h1>
              <p className={`text-xs ${textMuted}`}>Comissoes e historico</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTema}
            className={`rounded-full h-9 w-9 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
          >
            {isDay ? (
              <Moon className="h-4 w-4 text-gray-500" />
            ) : (
              <Sun className="h-4 w-4 text-[#5BA4C9]" />
            )}
          </Button>
        </div>
      </header>
      <div className="max-w-5xl mx-auto px-4"><FinancialOverview/></div>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5 pb-24">
        {sessionError && <p role="alert">{sessionError.message}</p>}
        {/* Filter tabs */}
        <div className="flex gap-2">
          {(['semana', 'mes', 'ano'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFiltroAtivo(f)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize ${
                filtroAtivo === f
                  ? isDay
                    ? 'bg-[#907AD6] text-white shadow-sm'
                    : 'bg-[#907AD6] text-white shadow-sm'
                  : isDay
                    ? 'bg-white text-gray-600 hover:bg-gray-50'
                    : 'bg-[#252830] text-gray-400 hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-5">
            {[1, 2].map(i => (
              <Card key={i} className={`border-0 shadow-sm ${cardBg}`}>
                <CardContent className="p-4 space-y-3">
                  {[1, 2, 3].map(j => (
                    <div key={j} className="flex items-center justify-between">
                      <div className="space-y-1.5">
                        <div className={`h-3.5 w-28 rounded ${isDay ? 'bg-gray-100' : 'bg-white/5'} animate-pulse`} />
                        <div className={`h-2.5 w-16 rounded ${isDay ? 'bg-gray-100' : 'bg-white/5'} animate-pulse`} />
                      </div>
                      <div className={`h-4 w-20 rounded ${isDay ? 'bg-gray-100' : 'bg-white/5'} animate-pulse`} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <>
            {/* ====== Section 1: Saldos a Pagar ====== */}
            <Card className={`border-0 shadow-sm ${cardBg}`}>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center gap-2">
                  <Wallet className={`h-4 w-4 ${isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'}`} />
                  <CardTitle className={`text-sm font-semibold ${textPrimary}`}>
                    Saldos a Pagar
                  </CardTitle>
                </div>
                <p className={`text-xs ${textMuted}`}>Comissoes pendentes dos profissionais</p>
                <p className={`text-[11px] ${textMuted}`}>Repasse parcial: ajuste o valor antes de pagar.</p>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                {balancesError && <p role="alert" className="text-sm mb-3">{balancesError} <button type="button" className="underline" onClick={() => void fetchSaldos().catch(() => {})}>Atualizar saldos</button></p>}
                {!balancesLoaded ? <p role="status">Saldos indisponíveis. Tente atualizar.</p> : saldos.length === 0 ? (
                  <div className="py-6 text-center">
                    <Banknote className={`h-8 w-8 mx-auto mb-2 ${textMuted}`} />
                    <p className={`text-sm ${textMuted}`}>Nenhum saldo pendente</p>
                  </div>
                ) : (
                  <div className="space-y-0">
                    {saldos.map((item, idx) => (
                      <div key={item.profissionalId}>
                        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div className="flex-1 min-w-0 mr-3">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={`text-sm font-medium truncate ${textPrimary}`}>{item.nome}</span>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] px-1.5 py-0 border-0 shrink-0 ${getVinculoClass(item.tipoVinculo)}`}
                              >
                                {item.tipoVinculo}
                              </Badge>
                            </div>
                            <span className={`text-xs ${textMuted}`}>Saldo acumulado</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto min-w-0">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                item.saldoAPagar > 0
                                  ? isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'
                                  : textMuted
                              }`}
                            >
                              {fmt(item.saldoAPagar)}
                            </span>
                            <RepasseControl item={item} scope={scope ?? null} onConfirmed={fetchSaldos} isDay={isDay} />
                          </div>
                        </div>
                        {idx < saldos.length - 1 && (
                          <Separator className={`${borderColor}`} />
                        )}
                      </div>
                    ))}

                    {/* Total */}
                    <Separator className={`${borderColor} my-1`} />
                    <div className="flex items-center justify-between pt-3">
                      <span className={`text-sm font-semibold ${textPrimary}`}>Total a pagar</span>
                      <span
                        className={`text-base font-bold tabular-nums ${
                          isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'
                        }`}
                      >
                        {fmt(totalGeral)}
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ====== Section 2: Historico ====== */}
            <Card className={`border-0 shadow-sm ${cardBg}`}>
              <CardHeader className="pb-2 pt-4 px-4">
                <div className="flex items-center gap-2">
                  <History className={`h-4 w-4 ${isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'}`} />
                  <CardTitle className={`text-sm font-semibold ${textPrimary}`}>
                    Historico
                  </CardTitle>
                </div>
                <p className={`text-xs ${textMuted}`}>
                {filtroAtivo === 'semana' ? 'Ultimos 7 dias' : filtroAtivo === 'mes' ? 'Ultimos 30 dias' : 'Ultimos 12 meses'} {historyVisible && <> &middot; {historicoQtd} atendimento{historicoQtd !== 1 ? 's' : ''}</>}</p>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-5">
                {historyError && <p role="alert">{historyError} {historyVisible && 'Os dados exibidos podem estar desatualizados.'} <button type="button" className="underline" onClick={() => void fetchHistorico().catch(() => {})}>Atualizar histórico</button></p>}
                {!historyVisible ? <p role="status">Histórico indisponível para este período.</p> : <>
                {/* Mini Bar Chart */}
                <div className="flex items-end gap-2 h-28 px-1">
                  {chartData.map((d, i) => {
                    const heightPct = maxChartValue > 0 ? (d.value / maxChartValue) * 100 : 0
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                        <span className={`text-[10px] font-medium tabular-nums ${d.value > 0 ? (isDay ? 'text-[#907AD6]' : 'text-[#907AD6]') : 'transparent'}`}>
                          {d.value > 0 ? (d.value >= 1000 ? `${(d.value / 1000).toFixed(1)}k` : d.value.toFixed(0)) : '0'}
                        </span>
                        <div
                          className={`w-full rounded-md transition-all duration-500 ${
                            isDay
                              ? 'bg-gradient-to-t from-[#907AD6] to-[#B5838D]'
                              : 'bg-gradient-to-t from-[#907AD6] to-[#5BA4C9]'
                          }`}
                          style={{ height: `${Math.max(heightPct, 4)}%`, minHeight: d.value > 0 ? 8 : 4 }}
                        />
                        <span className={`text-[10px] capitalize ${textMuted}`}>{d.label}</span>
                      </div>
                    )
                  })}
                </div>

                {/* Total row */}
                <div className={`flex items-center justify-between px-1 py-2 rounded-lg ${isDay ? 'bg-[#907AD6]/5' : 'bg-[#907AD6]/10'}`}>
                  <span className={`text-xs font-medium ${textSecondary}`}>Total do periodo</span>
                  <span className={`text-sm font-bold ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`}>
                    {fmt(historicoTotal)}
                  </span>
                </div>

                {/* Historico list */}
                {historico.length === 0 ? (
                  <div className="py-6 text-center">
                    <History className={`h-8 w-8 mx-auto mb-2 ${textMuted}`} />
                    <p className={`text-sm ${textMuted}`}>Nenhum atendimento finalizado</p>
                  </div>
                ) : (
                  <div className="space-y-0 max-h-96 overflow-y-auto">
                    {historico.map((item, idx) => (
                      <div key={item.id}>
                        <div className="py-3">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className={`text-sm font-medium truncate ${textPrimary}`}>{item.cliente}</span>
                              </div>
                              <p className={`text-xs truncate ${textSecondary}`}>
                                {item.servico} &middot; {item.profissional}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`text-sm font-semibold tabular-nums ${textPrimary}`}>{fmt(item.valor)}</p>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] px-1.5 py-0 border-0 mt-0.5 ${getFormaClass(item.formaPagamento)}`}
                              >
                                {item.formaLabel}
                              </Badge>
                            </div>
                          </div>
                          <p className={`text-[11px] ${textMuted}`}>
                            {item.data} &middot; {item.horario}
                          </p>
                        </div>
                        {idx < historico.length - 1 && <Separator className={borderColor} />}
                      </div>
                    ))}
                  </div>
                )}
                </>}
              </CardContent>
            </Card>
          </>
        )}
      </main>

      <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={userName} />
      <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />
    </div>
  )
}
