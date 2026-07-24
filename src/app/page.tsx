'use client'

import { useEffect, useState, useCallback } from 'react'
import { useTema } from '@/hooks/useTema'
import Link from 'next/link'
import {
  Calendar,
  DollarSign,
  TrendingUp,
  Users,
  Clock,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  RefreshCw,
  CheckCircle2,
  Circle,
  CreditCard,
  Banknote,
  Smartphone,
  X,
  Loader2,
  Check,
  History,
  Plus,
  UserPlus,
  Settings,
  Ban,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { OnboardingWizard } from '@/components/onboarding-wizard'

// --- Types ---
interface AgendaItem {
  id: string
  horario: string
  cliente: string
  profissional: string
  servico: string
  servicoId: string
  adicionais: string[]
  status: string
  preco: number
}

interface ResumoData {
  faturamentoBruto: number
  totalComissaoProfissional: number
  lucroSalao: number
  quantidadeAtendimentos: number
  formas: { forma: string; valor: number }[]
}

interface SaldoItem {
  profissionalId: string
  nome: string
  tipoVinculo: string
  geraFinanceiro: boolean
  saldoAPagar: number
}

const FORMAS_PAGAMENTO = [
  { value: 'pix', label: 'PIX', icon: Smartphone },
  { value: 'dinheiro', label: 'Dinheiro', icon: Banknote },
  { value: 'debito', label: 'Debito', icon: CreditCard },
  { value: 'credito_vista', label: 'Credito a Vista', icon: CreditCard },
] as const

type FormaPagamento = typeof FORMAS_PAGAMENTO[number]['value']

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

interface ClienteOption {
  id: string
  nome: string
  telefone: string
}

interface ProfissionalOption {
  id: string
  nome: string
  tipoVinculo: string
  geraFinanceiro: boolean
}

interface ServicoOption {
  id: string
  nome: string
  precoBase: number
  duracaoMinutos: number
  upsells: { id: string; nome: string; preco: number; duracaoMinutos: number }[]
}

// --- Formatacao ---
function fmt(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formaIcon(forma: string) {
  switch (forma) {
    case 'PIX': return <Smartphone className="h-3.5 w-3.5" />
    case 'Dinheiro': return <Banknote className="h-3.5 w-3.5" />
    default: return <CreditCard className="h-3.5 w-3.5" />
  }
}

// --- Skeleton Cards ---
function SkeletonCard() {
  return (
    <Card className="border-0 shadow-sm">
      <CardContent className="p-4">
        <Skeleton className="h-4 w-24 mb-2" />
        <Skeleton className="h-8 w-32 mb-1" />
        <Skeleton className="h-3 w-20" />
      </CardContent>
    </Card>
  )
}

function SkeletonAgendaItem() {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-card/50 animate-pulse">
      <Skeleton className="h-10 w-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
  )
}

// --- Main Dashboard ---
export default function Dashboard() {
  const { tema, toggleTema, isDay } = useTema()
  const [agenda, setAgenda] = useState<{ salon: string; data: string; agendamentos: AgendaItem[] } | null>(null)
  const [resumo, setResumo] = useState<ResumoData | null>(null)
  const [loading, setLoading] = useState(true)
  const [agendaAberta, setAgendaAberta] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [userNome, setUserNome] = useState('')
  const [fechandoId, setFechandoId] = useState<string | null>(null)
  const [modalAberto, setModalAberto] = useState(false)
  const [formaSelecionada, setFormaSelecionada] = useState<FormaPagamento | null>(null)
  const [fechando, setFechando] = useState(false)
  const [sucessoMsg, setSucessoMsg] = useState<string | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [onboardingCompleto, setOnboardingCompleto] = useState<boolean | null>(null)
  const [cancelandoId, setCancelandoId] = useState<string | null>(null)
  const [valorCobrado, setValorCobrado] = useState<string>('')
  const [reguasOptions, setReguasOptions] = useState<{ id: string; nome: string }[]>([])
  const [reguaSelecionada, setReguaSelecionada] = useState('')
  const fetchData = useCallback(async () => {
    try {
      const [agendaRes, resumoRes] = await Promise.all([
        fetch('/api/agenda'),
        fetch('/api/resumo'),
      ])
      const [agendaData, resumoData] = await Promise.all([
        agendaRes.json(),
        resumoRes.json(),
      ])
      setAgenda(agendaData)
      setResumo(resumoData)
    } catch (err) {
      console.error('Erro ao buscar dados:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void fetchData())
    // Verifica onboarding
    fetch('/api/onboarding/status')
      .then(r => r.json())
      .then(data => setOnboardingCompleto(data.completo))
      .catch(() => setOnboardingCompleto(true))
    // Busca dados do usuario
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(data => { if (data.nome) setUserNome(data.nome) })
      .catch(() => {})
  }, [fetchData])

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchData()
    setTimeout(() => setRefreshing(false), 600)
  }

  const abrirFechar = async (item: AgendaItem) => {
    setFechandoId(item.id)
    setFormaSelecionada(null)
    setValorCobrado('')
    setReguaSelecionada('')
    setReguasOptions([])
    setModalAberto(true)
    // Busca reguas do servico
    try {
      const r = await fetch(`/api/servicos/${item.servicoId}/reguas`)
      if (r.ok) {
        const data = await r.json()
        setReguasOptions(data)
        if (data.length > 0) setReguaSelecionada(data[0].nome)
      }
    } catch { /* ignore */ }
  }

  const itemFechando = agenda?.agendamentos.find(a => a.id === fechandoId)
  const temDesconto = valorCobrado !== '' && itemFechando && Number(valorCobrado) < itemFechando.preco

  const confirmarFechar = async () => {
    if (!fechandoId || !formaSelecionada) return
    setFechando(true)
    try {
      const bodyData: Record<string, string | number> = { agendamentoId: fechandoId, formaPagamento: formaSelecionada }
      if (reguaSelecionada) bodyData.reguaNome = reguaSelecionada
      if (temDesconto) bodyData.valorCobrado = Number(valorCobrado)
      const res = await fetch('/api/atendimentos/fechar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      })
      const data = await res.json()
      if (res.ok) {
        setModalAberto(false)
        const descontoMsg = data.descontoAplicado > 0 ? ` (desc ${fmt(data.descontoAplicado)})` : ''
        setSucessoMsg(`Fechado! ${fmt(data.valorTotal)}${descontoMsg} via ${FORMAS_PAGAMENTO.find(f => f.value === formaSelecionada)?.label}`)
        setTimeout(() => setSucessoMsg(null), 3000)
        await fetchData()
      } else {
        alert(data.erro || 'Erro ao fechar')
      }
    } catch (err) {
      console.error(err)
      alert('Erro de conexao')
    } finally {
      setFechando(false)
    }
  }

  const handleCancelar = async (id: string) => {
    if (cancelandoId) return
    if (!confirm('Cancelar este agendamento?')) return
    setCancelandoId(id)
    try {
      const res = await fetch('/api/agenda/cancelar', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agendamentoId: id }),
      })
      if (res.ok) {
        setSucessoMsg('Agendamento cancelado')
        setTimeout(() => setSucessoMsg(null), 3000)
        await fetchData()
      } else {
        const data = await res.json()
        alert(data.erro || 'Erro ao cancelar')
      }
    } catch { alert('Erro de conexao') }
    finally { setCancelandoId(null) }
  }

  const agendadosHoje = agenda?.agendamentos.filter(a => a.status === 'agendado').length ?? 0
  const finalizadosHoje = resumo?.quantidadeAtendimentos ?? 0

  // Cores baseadas no tema
  const accentBg = isDay ? 'bg-[#F28482]' : 'bg-[#264653]'
  const accentText = isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'
  const accentBgSoft = isDay ? 'bg-[#F28482]/10' : 'bg-[#264653]/20'

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md border-b transition-colors duration-500"
        style={{ borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)', backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)' }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm ${accentBg}`}
              style={{ background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)' }}>
              F
            </div>
            <div>
              <h1 className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>
                Fechou
              </h1>
              <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                {agenda?.salon ?? 'Studio da Ana'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRefresh}
              className={`rounded-full h-9 w-9 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''} ${isDay ? 'text-gray-500' : 'text-gray-400'}`} />
            </Button>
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
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5 pb-20">
        {/* Data de hoje */}
        <div className="flex items-center gap-2">
          <Calendar className={`h-4 w-4 ${isDay ? 'text-[#B5838D]' : 'text-[#907AD6]'}`} />
          <span className={`text-sm font-medium capitalize ${isDay ? 'text-gray-600' : 'text-gray-300'}`}>
            {agenda?.data ?? 'Carregando...'}
          </span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : (
            <>
              <Card className={`border-0 shadow-sm transition-colors duration-500 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className={`h-4 w-4 ${accentText}`} />
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                      Faturamento
                    </span>
                  </div>
                  <p className={`text-xl font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    {fmt(resumo?.faturamentoBruto ?? 0)}
                  </p>
                </CardContent>
              </Card>

              <Card className={`border-0 shadow-sm transition-colors duration-500 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className={`h-4 w-4 ${isDay ? 'text-green-500' : 'text-green-400'}`} />
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                      Lucro Salao
                    </span>
                  </div>
                  <p className={`text-xl font-bold ${isDay ? 'text-green-600' : 'text-green-400'}`}>
                    {fmt(resumo?.lucroSalao ?? 0)}
                  </p>
                </CardContent>
              </Card>

              <Card className={`border-0 shadow-sm transition-colors duration-500 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle2 className={`h-4 w-4 ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`} />
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                      Finalizados
                    </span>
                  </div>
                  <p className={`text-xl font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    {finalizadosHoje}
                    <span className={`text-sm font-normal ml-1 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>hoje</span>
                  </p>
                </CardContent>
              </Card>

              <Card className={`border-0 shadow-sm transition-colors duration-500 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className={`h-4 w-4 ${isDay ? 'text-[#B5838D]' : 'text-[#B5838D]'}`} />
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                      Agendados
                    </span>
                  </div>
                  <p className={`text-xl font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    {agendadosHoje}
                    <span className={`text-sm font-normal ml-1 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>pendentes</span>
                  </p>
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Agenda do Dia */}
        <Card className={`border-0 shadow-sm transition-colors duration-500 overflow-hidden ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
          <CardHeader className="pb-2 pt-4 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className={`h-4 w-4 ${accentText}`} />
                <CardTitle className={`text-base font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                  Agenda do Dia
                </CardTitle>
                <Badge variant="secondary" className={`text-xs ${accentBgSoft} ${accentText} border-0 font-medium`}>
                  {agenda?.agendamentos.length ?? 0}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAgendaAberta(!agendaAberta)}
                className={`h-7 w-7 p-0 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
              >
                {agendaAberta
                  ? <ChevronUp className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                  : <ChevronDown className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                }
              </Button>
            </div>
          </CardHeader>
          {agendaAberta && (
            <CardContent className="px-4 pb-4">
              {loading ? (
                <div className="space-y-2">
                  <SkeletonAgendaItem />
                  <SkeletonAgendaItem />
                  <SkeletonAgendaItem />
                </div>
              ) : agenda && agenda.agendamentos.length > 0 ? (
                <div className="space-y-2">
                  {agenda.agendamentos.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center gap-3 p-3 rounded-xl transition-colors duration-300 ${
                        item.status === 'finalizado'
                          ? (isDay ? 'bg-gray-50' : 'bg-white/5')
                          : (isDay ? 'bg-[#F28482]/5 border border-[#F28482]/20' : 'bg-[#264653]/20 border border-[#264653]/40')
                      }`}
                    >
                      {/* Horario */}
                      <div className={`flex flex-col items-center justify-center min-w-[48px] h-11 rounded-lg ${accentBgSoft}`}>
                        <span className={`text-sm font-bold ${accentText}`}>{item.horario}</span>
                      </div>
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>
                          {item.cliente}
                        </p>
                        <p className={`text-xs truncate ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>
                          {item.servico}{item.adicionais.length > 0 ? ` + ${item.adicionais.join(', ')}` : ''}
                        </p>
                        <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                          {item.profissional}
                        </p>
                      </div>
                      {/* Status + Acao */}
                      <div className="flex flex-col items-end gap-1.5">
                        {item.status === 'finalizado' ? (
                          <>
                            <Badge className="bg-green-100 text-green-700 border-0 text-[10px] font-medium">
                              Fechado
                            </Badge>
                            <span className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>
                              {fmt(item.preco)}
                            </span>
                          </>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleCancelar(item.id)}
                              disabled={cancelandoId === item.id}
                              className={`p-1.5 rounded-lg transition-colors ${isDay ? 'hover:bg-red-50 text-gray-300 hover:text-red-500' : 'hover:bg-red-900/20 text-gray-500 hover:text-red-400'}`}
                              title="Cancelar agendamento"
                            >
                              {cancelandoId === item.id
                                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                : <Ban className="h-3.5 w-3.5" />
                              }
                            </button>
                            <Button
                              size="sm"
                              className={`h-7 text-[11px] font-medium text-white border-0 rounded-lg ${accentBg} hover:opacity-90`}
                              onClick={() => abrirFechar(item)}
                            >
                              Fechar
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={`text-sm text-center py-6 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                  Nenhum agendamento para hoje
                </p>
              )}
            </CardContent>
          )}
        </Card>

        {/* Formas de Pagamento */}
        {resumo && resumo.formas.length > 0 && (
          <Card className={`border-0 shadow-sm transition-colors duration-500 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
            <CardHeader className="pb-2 pt-4 px-4">
              <div className="flex items-center gap-2">
                <CreditCard className={`h-4 w-4 ${accentText}`} />
                <CardTitle className={`text-base font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                  Recebido Hoje
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="space-y-2">
                {resumo.formas.map((f, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`p-1.5 rounded-lg ${accentBgSoft}`}>
                        {formaIcon(f.forma)}
                      </div>
                      <span className={`text-sm ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>{f.forma}</span>
                    </div>
                    <span className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {fmt(f.valor)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

      </main>

      {/* ====== MODAL: Fechar Atendimento ====== */}
      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent className={`sm:max-w-md ${isDay ? 'bg-white' : 'bg-[#252830]'} border-0 shadow-xl`}>
          <DialogHeader>
            <DialogTitle className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
              Fechar Atendimento
            </DialogTitle>
            <DialogDescription className={isDay ? 'text-gray-500' : 'text-gray-400'}>
              {itemFechando?.cliente} &middot; {itemFechando?.servico}
              {(itemFechando?.adicionais?.length ?? 0) > 0 && ` + ${itemFechando?.adicionais?.join(', ')}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Forma de pagamento */}
            <div className="space-y-2">
              <label className={`text-sm font-semibold ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Forma de Pagamento</label>
              <div className="grid grid-cols-2 gap-2">
                {FORMAS_PAGAMENTO.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setFormaSelecionada(f.value)}
                    className={`flex items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all ${
                      formaSelecionada === f.value
                        ? (isDay ? 'border-[#907AD6] bg-[#907AD6]/5 text-[#907AD6]' : 'border-[#907AD6] bg-[#907AD6]/10 text-[#907AD6]')
                        : (isDay ? 'border-gray-200 text-gray-600 hover:border-gray-300' : 'border-white/10 text-gray-400 hover:border-white/20')
                    }`}
                  >
                    <f.icon className="h-4 w-4" />
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Seletor de Régua */}
            {reguasOptions.length > 1 && (
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Regua de Comissao</label>
                <select
                  value={reguaSelecionada}
                  onChange={e => setReguaSelecionada(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
                    isDay ? 'bg-white border-gray-200 text-gray-900' : 'bg-white/5 border-white/10 text-white'
                  }`}
                >
                  {reguasOptions.map(r => (
                    <option key={r.id} value={r.nome}>{r.nome}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Valor cobrado (desconto) */}
            <div className="space-y-1.5">
              <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>
                Valor Cobrado {temDesconto && (
                  <span className="text-red-500 ml-1">(-{fmt((itemFechando?.preco ?? 0) - Number(valorCobrado))})</span>
                )}
              </label>
              <input
                type="text"
                inputMode="decimal"
                step="0.01"
                placeholder={itemFechando ? `Padrao: ${fmt(itemFechando.preco)}` : '0,00'}
                value={valorCobrado}
                onChange={e => setValorCobrado(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
                  isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#F28482]' : 'bg-white/5 border-white/10 text-white focus:border-[#F28482]'
                }`}
              />
              <p className={`text-[10px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                Deixe vazio para preco cheio. Adicionais nao sofrem desconto.
              </p>
            </div>

            {/* Total preview */}
            <div className={`p-3 rounded-xl ${isDay ? 'bg-gray-50' : 'bg-white/[0.03]'}`}>
              <div className="flex justify-between">
                <span className={`text-sm ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Total</span>
                <span className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                  {fmt(temDesconto ? Number(valorCobrado) + (itemFechando?.adicionais.reduce((s) => s, 0) ?? 0) : (itemFechando?.preco ?? 0))}
                </span>
              </div>
            </div>

            <Button
              onClick={confirmarFechar}
              disabled={fechando || !formaSelecionada}
              className={`w-full text-white border-0 disabled:opacity-50 ${
                isDay ? 'bg-[#F28482] hover:bg-[#e07775]' : 'bg-[#264653] hover:bg-[#2d5263]'
              }`}
            >
              {fechando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Fechando...</> : 'Confirmar Fechamento'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={userNome} />
      <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />

      {/* Onboarding */}
      {onboardingCompleto === false && (
        <OnboardingWizard onComplete={() => { setOnboardingCompleto(true); fetchData() }} />
      )}
    </div>
  )
}
