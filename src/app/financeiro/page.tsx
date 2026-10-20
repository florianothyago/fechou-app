'use client'

import {FinancialOverview} from '@/components/financial-overview'
import { useEffect, useState, useCallback } from 'react'
import { Coins, Sun, Moon, Loader2, Wallet, History, Banknote } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'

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

interface ResumoDiario {
  dia: string
  total: number
}

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function FinanceiroPage() {
  const { tema, toggleTema, isDay } = useTema()
  const { userName } = useSession()
  const [loading, setLoading] = useState(true)
  const [pagandoId, setPagandoId] = useState<string | null>(null)
  const [valoresParciais, setValoresParciais] = useState<Record<string, string>>({})
  const [erroRepasse, setErroRepasse] = useState<string | null>(null)
  const [saldos, setSaldos] = useState<SaldoItem[]>([])
  const [totalGeral, setTotalGeral] = useState(0)
  const [historico, setHistorico] = useState<HistoricoItem[]>([])
  const [resumoDiario, setResumoDiario] = useState<ResumoDiario[]>([])
  const [historicoTotal, setHistoricoTotal] = useState(0)
  const [historicoQtd, setHistoricoQtd] = useState(0)
  const [filtroAtivo, setFiltroAtivo] = useState<'semana' | 'mes' | 'ano'>('semana')
  const [configOpen, setConfigOpen] = useState(false)

  const fetchSaldos = useCallback(async () => {
    try {
      const res = await fetch('/api/saldos')
      const data = await res.json()
      setSaldos(data.profissionais ?? [])
      setTotalGeral(data.totalGeral ?? 0)
    } catch (err) {
      console.error('Erro ao buscar saldos:', err)
    }
  }, [])

  const fetchHistorico = useCallback(async () => {
    try {
      const res = await fetch(`/api/historico?periodo=${filtroAtivo}`)
      const data = await res.json()
      setHistorico(data.itens ?? [])
      setResumoDiario(data.resumoDiario ?? [])
      setHistoricoTotal(data.total ?? 0)
      setHistoricoQtd(data.quantidade ?? 0)
    } catch (err) {
      console.error('Erro ao buscar historico:', err)
    }
  }, [filtroAtivo])

  useEffect(() => {
    queueMicrotask(() => {
      Promise.all([fetchSaldos(), fetchHistorico()]).finally(() => setLoading(false))
    })
  }, [fetchSaldos, fetchHistorico])

  const handlePagar = async (item: SaldoItem) => {
    if (pagandoId) return

    const valorInformado = Number(valoresParciais[item.profissionalId] ?? item.saldoAPagar)
    if (!Number.isFinite(valorInformado) || valorInformado <= 0) {
      setErroRepasse('Informe um valor válido para o repasse.')
      return
    }

    if (valorInformado > item.saldoAPagar) {
      setErroRepasse('Valor informado excede o saldo disponível.')
      return
    }

    const valor = Number(valorInformado.toFixed(2))
    setErroRepasse(null)
    setPagandoId(item.profissionalId)
    try {
      const res = await fetch('/api/saldos/pagar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profissionalId: item.profissionalId, valor }),
      })
      if (res.ok) {
        const data = await res.json()
        setValoresParciais(prev => ({
          ...prev,
          [item.profissionalId]: String(Math.max(0, Number(data.saldoRestante ?? item.saldoAPagar - valor) || 0)),
        }))
        await fetchSaldos()
      } else {
        const data = await res.json().catch(() => ({}))
        setErroRepasse(data.erro || 'Não foi possível processar o repasse.')
      }
    } catch (err) {
      console.error('Erro ao pagar:', err)
      setErroRepasse('Não foi possível processar o repasse.')
    } finally {
      setPagandoId(null)
    }
  }

  // --- Derived ---
  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const textPrimary = isDay ? 'text-gray-900' : 'text-white'
  const textSecondary = isDay ? 'text-gray-500' : 'text-gray-400'
  const textMuted = isDay ? 'text-gray-400' : 'text-gray-500'
  const borderColor = isDay ? 'border-gray-100' : 'border-white/5'

  // Mini chart: ensure 7 bars for last 7 days
  const chartData: { label: string; value: number }[] = (() => {
    const days: { label: string; value: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const label = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
      const labelFormatted = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
      const found = (resumoDiario ?? []).find(r => r.dia === labelFormatted)
      days.push({ label, value: found?.total ?? 0 })
    }
    return days
  })()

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
                {saldos.length === 0 ? (
                  <div className="py-6 text-center">
                    <Banknote className={`h-8 w-8 mx-auto mb-2 ${textMuted}`} />
                    <p className={`text-sm ${textMuted}`}>Nenhum saldo pendente</p>
                  </div>
                ) : (
                  <div className="space-y-0">
                    {erroRepasse && (
                      <div className={`mb-3 rounded-lg border px-3 py-2 text-sm ${isDay ? 'border-red-200 bg-red-50 text-red-700' : 'border-red-900/40 bg-red-950/30 text-red-300'}`}>
                        {erroRepasse}
                      </div>
                    )}
                    {saldos.map((item, idx) => (
                      <div key={item.profissionalId}>
                        <div className="flex items-center justify-between py-3">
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
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                item.saldoAPagar > 0
                                  ? isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'
                                  : textMuted
                              }`}
                            >
                              {fmt(item.saldoAPagar)}
                            </span>
                            {item.saldoAPagar > 0 && (
                              <div className="flex items-center gap-2">
                                <div className="flex flex-col items-end gap-1">
                                  <label htmlFor={`valor-repasse-${item.profissionalId}`} className={`text-[10px] ${textMuted}`}>
                                    Repasse parcial
                                  </label>
                                  <input
                                    id={`valor-repasse-${item.profissionalId}`}
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    max={item.saldoAPagar}
                                    value={valoresParciais[item.profissionalId] ?? item.saldoAPagar}
                                    onChange={(e) => setValoresParciais(prev => ({ ...prev, [item.profissionalId]: e.target.value }))}
                                    className={`h-8 w-24 rounded-md border px-2 text-sm ${isDay ? 'border-gray-200 bg-white' : 'border-white/10 bg-[#1F232B] text-white'}`}
                                    aria-label="Valor do repasse"
                                  />
                                </div>
                                <Button
                                  size="sm"
                                  className={`h-7 px-3 text-xs font-medium text-white border-0 rounded-lg gap-1 ${
                                    isDay ? 'bg-[#907AD6] hover:bg-[#7D6AC2]' : 'bg-[#907AD6] hover:bg-[#7D6AC2]'
                                  }`}
                                  disabled={pagandoId === item.profissionalId}
                                  onClick={() => handlePagar(item)}
                                >
                                  {pagandoId === item.profissionalId ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : null}
                                  Pagar
                                </Button>
                              </div>
                            )}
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
                {filtroAtivo === 'semana' ? 'Ultimos 7 dias' : filtroAtivo === 'mes' ? 'Ultimos 30 dias' : 'Ultimos 12 meses'} &middot; {historicoQtd} atendimento{historicoQtd !== 1 ? 's' : ''}</p>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-5">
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
