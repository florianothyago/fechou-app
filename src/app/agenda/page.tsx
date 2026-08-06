'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  Calendar, ChevronLeft, ChevronRight, Plus, Loader2, Check, X, UserPlus,
  Sun, Moon, Clock, AlertTriangle, Search, Ban,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'

// --- Types ---
interface AgendaItem {
  id: string; horario: string; cliente: string; profissional: string
  profissionalId: string; servico: string; servicoId: string; adicionais: string[]
  adicionaisDetalhe: { id: string; nome: string; preco: number; duracaoMinutos: number }[]
  status: string; preco: number; observacoes?: string | null; duracaoMinutos?: number
}
interface ClienteOption { id: string; nome: string; telefone: string }
interface ProfissionalOption { id: string; nome: string; tipoVinculo: string }
interface ServicoOption {
  id: string; nome: string; precoBase: number; duracaoMinutos: number
  upsells: { id: string; nome: string; preco: number; duracaoMinutos: number }[]
}
interface SlotOcupado {
  horario: string
  profissionalId: string
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
const MESES = ['Janeiro','Fevereiro','Marco','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

function fmt(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }

function diasNoMes(ano: number, mes: number) {
  const primeiro = new Date(ano, mes, 1).getDay()
  const total = new Date(ano, mes + 1, 0).getDate()
  const dias: (number | null)[] = []
  for (let i = 0; i < primeiro; i++) dias.push(null)
  for (let d = 1; d <= total; d++) dias.push(d)
  return dias
}

function horaParaMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

export default function AgendaPage() {
  const { tema, toggleTema, isDay } = useTema()
  const { userName, user } = useSession()
  const slug = user?.slug ?? ''

  // Calendário
  const hoje = new Date()
  const [ano, setAno] = useState(hoje.getFullYear())
  const [mes, setMes] = useState(hoje.getMonth())
  const [diaSel, setDiaSel] = useState(hoje.getDate())

  // Dados
  const [agendamentos, setAgendamentos] = useState<AgendaItem[]>([])
  const [loading, setLoading] = useState(false)
  const [diasComAgendamento, setDiasComAgendamento] = useState<Set<number>>(new Set())
  const [slotsDisponiveis, setSlotsDisponiveis] = useState<string[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)

  // Bottom Sheet state
  const [sheetOpen, setSheetOpen] = useState(false)
  const [clientes, setClientes] = useState<ClienteOption[]>([])
  const [profissionais, setProfissionais] = useState<ProfissionalOption[]>([])
  const [servicos, setServicos] = useState<ServicoOption[]>([])
  const [novoCliente, setNovoCliente] = useState(false)
  const [criando, setCriando] = useState(false)
  const [upsells, setUpsells] = useState<string[]>([])
  const [clienteSearch, setClienteSearch] = useState('')
  const [form, setForm] = useState({
    clienteId: '', clienteNome: '', clienteTelefone: '',
    profissionalId: '', servicoId: '', data: '', hora: '09:00',
  })
  const [sucessoMsg, setSucessoMsg] = useState<string | null>(null)
  const [cancelandoId, setCancelandoId] = useState<string | null>(null)
  const [configOpen, setConfigOpen] = useState(false)

  const dataSelStr = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(diaSel).padStart(2, '0')}`

  // Buscar agendamentos do mês para destacar dias
  useEffect(() => {
    const fetchMes = async () => {
      const inicio = `${ano}-${String(mes + 1).padStart(2, '0')}-01`
      const ultimoDia = new Date(ano, mes + 1, 0).getDate()
      const fim = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`
      try {
        const res = await fetch(`/api/agenda/mes?inicio=${inicio}&fim=${fim}`)
        if (res.ok) {
          const data = await res.json()
          setDiasComAgendamento(new Set(data.dias))
        }
      } catch { /* ignore */ }
    }
    fetchMes()
  }, [ano, mes])

  // Buscar agendamentos do dia
  const fetchDia = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/agenda/dia?data=' + dataSelStr)
      if (res.ok) {
        const data = await res.json()
        setAgendamentos(data.agendamentos ?? [])
      }
    } catch { setAgendamentos([]) }
    finally { setLoading(false) }
  }, [dataSelStr])

  useEffect(() => {
    queueMicrotask(() => void fetchDia())
  }, [fetchDia])

  const navMes = (delta: number) => {
    let m = mes + delta
    let a = ano
    if (m > 11) { m = 0; a++ }
    if (m < 0) { m = 11; a-- }
    setMes(m); setAno(a); setDiaSel(1)
  }

  const selecionarDia = (d: number) => { setDiaSel(d) }

  // Build time slots grid from agendamentos
  const slotsGrid = useMemo(() => {
    // Create a map of horario -> list of agendamentos at that time
    const map = new Map<string, AgendaItem[]>()
    for (const a of agendamentos) {
      const existing = map.get(a.horario) ?? []
      existing.push(a)
      map.set(a.horario, existing)
    }
    return map
  }, [agendamentos])

  // Check if a slot has items for a specific professional
  const slotOcupadoPara = (horario: string, profId: string) => {
    const items = slotsGrid.get(horario) ?? []
    return items.some(i => i.profissionalId === profId)
  }

  // --- Bottom Sheet: Abrir agendamento via slot ---
  const abrirSlot = async (horario: string, profId?: string) => {
    setUpsells([])
    setNovoCliente(false)
    setClienteSearch('')
    setForm({
      clienteId: '', clienteNome: '', clienteTelefone: '',
      profissionalId: profId ?? profissionais[0]?.id ?? '',
      servicoId: '', data: dataSelStr, hora: horario,
    })
    try {
      const [cR, pR, sR] = await Promise.all([fetch('/api/clientes'), fetch('/api/profissionais'), fetch('/api/servicos')])
      const [cD, pD, sD] = await Promise.all([cR.json(), pR.json(), sR.json()])
      setClientes(cD); setProfissionais(pD); setServicos(sD)
      // Auto-select professional if only 1
      if (!profId && pD.length === 1) {
        setForm(prev => ({ ...prev, profissionalId: pD[0].id }))
      }
    } catch { /* ignore */ }
    setSheetOpen(true)
  }

  // Fetch disponibilidade for selected professional + service
  useEffect(() => {
    if (!sheetOpen || !form.profissionalId || !form.servicoId || !slug) return
    const servico = servicos.find(s => s.id === form.servicoId)
    if (!servico) return
    const upsellMinutos = upsells.reduce((acc, id) => {
      const u = servico.upsells.find(u2 => u2.id === id)
      return acc + (u?.duracaoMinutos ?? 0)
    }, 0)
    const duracaoTotal = servico.duracaoMinutos + upsellMinutos

    const query = new URLSearchParams({
      slug,
      profissionalId: form.profissionalId,
      data: dataSelStr,
      duracaoServico: String(duracaoTotal),
    })
    queueMicrotask(() => {
      setSlotsLoading(true)
      fetch(`/api/agenda/disponibilidade?${query}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => setSlotsDisponiveis(data.slots ?? []))
        .catch(() => setSlotsDisponiveis([]))
        .finally(() => setSlotsLoading(false))
    })
  }, [sheetOpen, form.profissionalId, form.servicoId, upsells, dataSelStr, servicos, slug])

  const criarAgendamento = async () => {
    const { profissionalId, servicoId, data, hora } = form
    if (!profissionalId || !servicoId || !data || !hora) return
    const clienteOk = novoCliente ? form.clienteNome.trim() : form.clienteId
    if (!clienteOk) return
    setCriando(true)
    try {
      const dataHora = `${data}T${hora}:00`
      const body: Record<string, string | string[]> = { profissionalId, servicoId, dataHora }
      if (novoCliente) { body.clienteNome = form.clienteNome; body.clienteTelefone = form.clienteTelefone }
      else { body.clienteId = form.clienteId }
      if (upsells.length > 0) body.upsellIds = upsells
      const res = await fetch('/api/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data2 = await res.json()
      if (res.ok) {
        setSheetOpen(false)
        setSucessoMsg(`${data2.cliente} agendada as ${data2.horario}`)
        setTimeout(() => setSucessoMsg(null), 3000)
        fetchDia()
      } else { alert(data2.erro || 'Erro ao agendar') }
    } catch { alert('Erro de conexao') }
    finally { setCriando(false) }
  }

  const servicoSel = servicos.find(s => s.id === form.servicoId)
  const isHoje = ano === hoje.getFullYear() && mes === hoje.getMonth() && diaSel === hoje.getDate()

  // Upsell totals
  const upsellTotalPreco = useMemo(() => {
    if (!servicoSel) return { preco: 0, minutos: 0 }
    return upsells.reduce((acc, id) => {
      const u = servicoSel.upsells.find(u2 => u2.id === id)
      return { preco: acc.preco + (u?.preco ?? 0), minutos: acc.minutos + (u?.duracaoMinutos ?? 0) }
    }, { preco: 0, minutos: 0 })
  }, [upsells, servicoSel])

  const duracaoTotal = (servicoSel?.duracaoMinutos ?? 0) + upsellTotalPreco.minutos
  const horaFim = form.hora ? `${String(Math.min(23, Math.floor(horaParaMinutos(form.hora) / 60 + (horaParaMinutos(form.hora) % 60 + duracaoTotal) / 60))).padStart(2, '0')}:${String((horaParaMinutos(form.hora) + duracaoTotal) % 60).padStart(2, '0')}` : ''

  // Check time conflict
  const horarioDisponivel = useMemo(() => {
    if (!form.hora || !duracaoTotal) return true
    return slotsDisponiveis.includes(form.hora)
  }, [form.hora, duracaoTotal, slotsDisponiveis])

  // Filtered clientes for search
  const clientesFiltrados = useMemo(() => {
    if (!clienteSearch.trim()) return clientes
    const q = clienteSearch.toLowerCase()
    return clientes.filter(c =>
      c.nome.toLowerCase().includes(q) || (c.telefone && c.telefone.includes(q))
    )
  }, [clientes, clienteSearch])

  const statusColor = (s: string) => {
    if (s === 'finalizado') return isDay ? 'bg-green-100 text-green-700' : 'bg-green-900/30 text-green-400'
    if (s === 'cancelado') return isDay ? 'bg-red-100 text-red-600' : 'bg-red-900/30 text-red-400'
    if (s === 'bloqueado' || s === 'bloqueio') return isDay ? 'bg-purple-100 text-purple-700' : 'bg-purple-900/30 text-purple-400'
    return isDay ? 'bg-amber-100 text-amber-700' : 'bg-amber-900/30 text-amber-400'
  }

  const handleCancelar = async (id: string) => {
    if (cancelandoId) return
    if (!confirm('Cancelar este agendamento?')) return
    setCancelandoId(id)
    try {
      const res = await fetch('/api/agenda/cancelar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agendamentoId: id }),
      })
      if (res.ok) {
        setSucessoMsg('Agendamento cancelado')
        setTimeout(() => setSucessoMsg(null), 3000)
        fetchDia()
      } else {
        const data = await res.json()
        alert(data.erro || 'Erro ao cancelar')
      }
    } catch { alert('Erro de conexao') }
    finally { setCancelandoId(null) }
  }

  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
    isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]' : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'
  }`

  // Horário de funcionamento do salão (busca da API)
  const [horaAbertura, setHoraAbertura] = useState(480)
  const [horaFechamento, setHoraFechamento] = useState(1200)

  useEffect(() => {
    fetch('/api/configuracoes')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setHoraAbertura(data.horaAbertura ?? 480)
          setHoraFechamento(data.horaFechamento ?? 1200)
        }
      })
      .catch(() => {})
  }, [])

  // Generate all slots for the day (usa horário do salão)
  const todosSlots = useMemo(() => {
    const slots: string[] = []
    for (let m = horaAbertura; m < horaFechamento; m += 30) {
      const h = Math.floor(m / 60)
      const min = m % 60
      slots.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`)
    }
    return slots
  }, [horaAbertura, horaFechamento])

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-500"
        style={{ borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)', backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)' }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm" style={{ background: 'linear-gradient(135deg, #907AD6, #B5838D)' }}>
              <Calendar className="h-4 w-4" />
            </div>
            <h1 className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>Agenda</h1>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleTema}
              className={`rounded-full h-9 w-9 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
              {isDay ? <Moon className="h-4 w-4 text-gray-500" /> : <Sun className="h-4 w-4 text-[#5BA4C9]" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5 pb-28">
        {/* Calendário */}
        <Card className={`border-0 shadow-sm ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => navMes(-1)} className={`p-1.5 rounded-lg transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
                <ChevronLeft className={`h-5 w-5 ${isDay ? 'text-gray-500' : 'text-gray-400'}`} />
              </button>
              <span className={`text-sm font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                {MESES[mes]} {ano}
              </span>
              <button onClick={() => navMes(1)} className={`p-1.5 rounded-lg transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
                <ChevronRight className={`h-5 w-5 ${isDay ? 'text-gray-500' : 'text-gray-400'}`} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {DIAS.map(d => (
                <div key={d} className={`text-center text-xs font-medium py-1 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{d}</div>
              ))}
              {diasNoMes(ano, mes).map((d, i) => {
                if (d === null) return <div key={`e-${i}`} />
                const temAgend = diasComAgendamento.has(d)
                const sel = d === diaSel
                const hoj = isHoje && d === hoje.getDate()
                return (
                  <button key={d} onClick={() => selecionarDia(d)}
                    className={`relative text-sm py-2.5 rounded-xl transition-all font-medium
                      ${sel ? 'bg-[#907AD6] text-white' : isDay ? 'text-gray-700 hover:bg-gray-100' : 'text-gray-300 hover:bg-white/10'}`}
                  >
                    {d}
                    {temAgend && !sel && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#907AD6]" />
                    )}
                    {hoj && !sel && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#F28482]" />
                    )}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Grade de Horários do Dia */}
        <Card className={`border-0 shadow-sm ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
          <CardHeader className="pb-2 pt-4 px-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#907AD6]" />
              <CardTitle className={`text-base font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                {String(diaSel).padStart(2, '0')}/{String(mes + 1).padStart(2, '0')}/{ano}
              </CardTitle>
              <Badge variant="secondary" className="text-xs bg-[#907AD6]/10 text-[#907AD6] border-0 font-medium">
                {agendamentos.length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-[#907AD6]" /></div>
            ) : (
              <div className="space-y-1">
                {todosSlots.map(slot => {
                  const items = slotsGrid.get(slot)
                  const temItens = items && items.length > 0
                  return (
                    <div key={slot}>
                      {/* Slot Header - always visible */}
                      <div className="flex items-center min-h-[32px]">
                        <span className={`text-[11px] font-mono font-medium w-12 shrink-0 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                          {slot}
                        </span>
                        {temItens ? (
                          <div className="flex-1 flex flex-wrap gap-1.5">
                            {items!.map(item => (
                              <div
                                key={item.id}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs flex-1 min-w-0 transition-colors ${
                                  item.status === 'finalizado'
                                    ? (isDay ? 'bg-green-50 border border-green-100' : 'bg-green-900/10 border border-green-900/20')
                                    : (isDay ? 'bg-[#907AD6]/5 border border-[#907AD6]/20' : 'bg-[#907AD6]/10 border border-[#907AD6]/30')
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className={`text-xs font-semibold truncate ${isDay ? 'text-gray-800' : 'text-gray-200'}`}>
                                    {item.cliente}
                                  </p>
                                  <p className={`text-[10px] truncate ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                                    {item.profissional} &middot; {item.status === 'bloqueado' ? (item.observacoes || 'Bloqueio de Horario') : item.servico}
                                    {item.duracaoMinutos ? ` · ${item.duracaoMinutos}min` : ''}
                                  </p>
                                </div>
                                <div className="text-right shrink-0 flex items-center gap-1.5">
                                  <div>
                                    <p className={`text-[11px] font-bold ${isDay ? 'text-gray-800' : 'text-white'}`}>
                                      {item.status === 'bloqueado' ? '—' : fmt(item.preco)}
                                    </p>
                                    <span className={`text-[9px] px-1.5 py-0 rounded-full font-medium ${statusColor(item.status)}`}>
                                      {item.status}
                                    </span>
                                  </div>
                                  {item.status === 'agendado' && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleCancelar(item.id) }}
                                      disabled={cancelandoId === item.id}
                                      className={`p-1 rounded-lg transition-colors ${isDay ? 'hover:bg-red-50 text-gray-300 hover:text-red-500' : 'hover:bg-red-900/20 text-gray-600 hover:text-red-400'}`}
                                      title="Cancelar"
                                    >
                                      {cancelandoId === item.id
                                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        : <Ban className="h-3.5 w-3.5" />
                                      }
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          /* Empty slot - clickable */
                          <button
                            onClick={() => abrirSlot(slot)}
                            className={`flex-1 min-h-[32px] rounded-lg border border-dashed transition-all text-center text-xs font-medium flex items-center justify-center gap-1 ${
                              isDay
                                ? 'border-gray-200 text-gray-300 hover:border-[#907AD6]/40 hover:text-[#907AD6]/60 hover:bg-[#907AD6]/5'
                                : 'border-white/10 text-gray-600 hover:border-[#264653]/60 hover:text-[#5BA4C9]/80 hover:bg-[#264653]/20'
                            }`}
                          >
                            <Plus className="h-3 w-3" /> Agendar
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* ====== BOTTOM SHEET: Novo Agendamento ====== */}
      {sheetOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50" onClick={() => setSheetOpen(false)} />

          {/* Sheet */}
          <div
            className={`relative w-full max-w-lg rounded-t-3xl max-h-[92vh] overflow-y-auto ${isDay ? 'bg-white' : 'bg-[#1A1C23]'}`}
            style={{ animation: 'slideUp 0.3s ease-out' }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className={`w-10 h-1 rounded-full ${isDay ? 'bg-gray-300' : 'bg-gray-600'}`} />
            </div>

            {/* Header */}
            <div className="px-5 pb-3 flex items-center justify-between">
              <div>
                <h2 className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>Novo Agendamento</h2>
                <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                  {form.data} &middot; {form.hora}
                  {servicoSel && (
                    <span className="ml-1">
                      &middot; {duracaoTotal}min &middot; {fmt((servicoSel.precoBase ?? 0) + upsellTotalPreco.preco)}
                    </span>
                  )}
                </p>
              </div>
              <button onClick={() => setSheetOpen(false)} className={`p-2 rounded-xl ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
                <X className={`h-5 w-5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
              </button>
            </div>

            <div className="px-5 pb-8 space-y-4">
              {/* Profissional (pre-filled if from slot) */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Profissional</label>
                <select
                  value={form.profissionalId}
                  onChange={e => setForm(p => ({ ...p, profissionalId: e.target.value }))}
                  className={inputClass}
                >
                  <option value="">Selecionar...</option>
                  {profissionais.map(p => <option key={p.id} value={p.id}>{p.nome} ({p.tipoVinculo})</option>)}
                </select>
              </div>

              {/* Cliente: Search by Name/WhatsApp */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Cliente</label>
                {novoCliente ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Nome do cliente *"
                      value={form.clienteNome}
                      onChange={e => setForm(p => ({ ...p, clienteNome: e.target.value }))}
                      className={inputClass}
                      autoFocus
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp"
                      value={form.clienteTelefone}
                      onChange={e => setForm(p => ({ ...p, clienteTelefone: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                ) : (
                  <div className="relative">
                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
                    <input
                      type="text"
                      placeholder="Buscar por nome ou WhatsApp..."
                      value={clienteSearch}
                      onChange={e => setClienteSearch(e.target.value)}
                      className={`${inputClass} pl-9`}
                    />
                    {/* Dropdown de resultados */}
                    {clienteSearch.trim() && (
                      <div className={`absolute top-full left-0 right-0 mt-1 rounded-xl border overflow-hidden z-10 max-h-40 overflow-y-auto ${isDay ? 'bg-white border-gray-200 shadow-lg' : 'bg-[#252830] border-white/10'}`}>
                        {clientesFiltrados.length > 0 ? (
                          clientesFiltrados.map(c => (
                            <button
                              key={c.id}
                              onClick={() => {
                                setForm(p => ({ ...p, clienteId: c.id }))
                                setClienteSearch('')
                              }}
                              className={`w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 transition-colors ${
                                form.clienteId === c.id
                                  ? (isDay ? 'bg-[#907AD6]/10 text-[#907AD6] font-semibold' : 'bg-[#907AD6]/20 text-[#907AD6] font-semibold')
                                  : (isDay ? 'hover:bg-gray-50 text-gray-800' : 'hover:bg-white/5 text-gray-200')
                              }`}
                            >
                              <span className="truncate">{c.nome}</span>
                              {c.telefone && <span className={`text-xs ml-auto shrink-0 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{c.telefone}</span>}
                            </button>
                          ))
                        ) : (
                          <div className={`px-3 py-3 text-center text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                            Nenhum encontrado
                          </div>
                        )}
                      </div>
                    )}
                    {/* Selected client display */}
                    {!clienteSearch.trim() && form.clienteId && (
                      <div className={`mt-1.5 px-3 py-2 rounded-lg flex items-center justify-between ${isDay ? 'bg-[#907AD6]/5 border border-[#907AD6]/20' : 'bg-[#907AD6]/10 border border-[#907AD6]/30'}`}>
                        <span className={`text-sm font-medium ${isDay ? 'text-gray-800' : 'text-white'}`}>
                          {clientes.find(c => c.id === form.clienteId)?.nome}
                        </span>
                        <button onClick={() => setForm(p => ({ ...p, clienteId: '' }))}>
                          <X className="h-3.5 w-3.5 text-gray-400" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button
                  onClick={() => { setNovoCliente(!novoCliente); setForm(p => ({ ...p, clienteId: '', clienteNome: '' })); setClienteSearch('') }}
                  className="text-xs font-medium flex items-center gap-1 text-[#907AD6]"
                >
                  <UserPlus className="h-3 w-3" />
                  {novoCliente ? 'Escolher existente' : 'Cadastrar novo'}
                </button>
              </div>

              {/* Serviço */}
              <div className="space-y-1.5">
                <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Servico</label>
                <select
                  value={form.servicoId}
                  onChange={e => { setForm(p => ({ ...p, servicoId: e.target.value })); setUpsells([]) }}
                  className={inputClass}
                >
                  <option value="">Selecionar...</option>
                  {servicos.map(s => (
                    <option key={s.id} value={s.id}>{s.nome} — {fmt(s.precoBase)} ({s.duracaoMinutos}min)</option>
                  ))}
                </select>
              </div>

              {/* Upsells com soma automática */}
              {servicoSel && servicoSel.upsells.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Adicionais</label>
                    {upsells.length > 0 && (
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        isDay ? 'bg-[#907AD6]/10 text-[#907AD6]' : 'bg-[#907AD6]/20 text-[#907AD6]'
                      }`}>
                        +{upsellTotalPreco.minutos}min &middot; +{fmt(upsellTotalPreco.preco)}
                      </span>
                    )}
                  </div>
                  {servicoSel.upsells.map(u => (
                    <label
                      key={u.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                        upsells.includes(u.id)
                          ? 'border-[#907AD6] bg-[#907AD6]/5'
                          : (isDay ? 'border-gray-100' : 'border-white/10')
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={upsells.includes(u.id)}
                        onChange={() => setUpsells(prev => prev.includes(u.id) ? prev.filter(x => x !== u.id) : [...prev, u.id])}
                        className="rounded"
                      />
                      <span className={`flex-1 text-sm ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>{u.nome}</span>
                      <span className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>+{u.duracaoMinutos}min</span>
                      <span className={`text-sm font-medium ${isDay ? 'text-gray-800' : 'text-white'}`}>{fmt(u.preco)}</span>
                    </label>
                  ))}

                  {/* Conflito de horário */}
                  {form.hora && servicoSel && !horarioDisponivel && (
                    <div className={`flex items-start gap-2 p-3 rounded-xl ${isDay ? 'bg-amber-50 border border-amber-200' : 'bg-amber-900/10 border border-amber-900/30'}`}>
                      <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <p className={`text-xs font-semibold ${isDay ? 'text-amber-700' : 'text-amber-400'}`}>
                          Conflito de Horario
                        </p>
                        <p className={`text-[11px] mt-0.5 ${isDay ? 'text-amber-600' : 'text-amber-500'}`}>
                          {duracaoTotal}min ({form.hora} - {horaFim}) nao cabem neste slot. O profissional ja tem agendamento neste periodo.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Data + Hora (data pre-filled, hora pode mudar) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Data</label>
                  <input
                    type="date"
                    value={form.data}
                    onChange={e => setForm(p => ({ ...p, data: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className={`text-xs font-semibold ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Hora</label>
                  <input
                    type="time"
                    value={form.hora}
                    onChange={e => setForm(p => ({ ...p, hora: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Resumo antes de confirmar */}
              {servicoSel && form.clienteId && (
                <div className={`p-3 rounded-xl space-y-1.5 ${isDay ? 'bg-gray-50' : 'bg-white/[0.03]'}`}>
                  <div className="flex justify-between">
                    <span className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Cliente</span>
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>
                      {clientes.find(c => c.id === form.clienteId)?.nome}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Servico</span>
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>
                      {servicoSel.nome}
                    </span>
                  </div>
                  {upsells.length > 0 && (
                    <div className="flex justify-between">
                      <span className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Adicionais</span>
                      <span className={`text-xs font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>
                        {fmt(upsellTotalPreco.preco)} (+{upsellTotalPreco.minutos}min)
                      </span>
                    </div>
                  )}
                  <div className={`flex justify-between pt-1.5 border-t ${isDay ? 'border-gray-200' : 'border-white/5'}`}>
                    <span className={`text-xs font-bold ${isDay ? 'text-gray-700' : 'text-gray-200'}`}>Total</span>
                    <span className={`text-sm font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {fmt(servicoSel.precoBase + upsellTotalPreco.preco)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Duracao Total</span>
                    <span className={`text-xs font-medium ${isDay ? 'text-gray-600' : 'text-gray-300'}`}>
                      {form.hora} - {horaFim} ({duracaoTotal}min)
                    </span>
                  </div>
                </div>
              )}

              <Button
                onClick={criarAgendamento}
                disabled={criando || !form.profissionalId || !form.servicoId || (!form.clienteId && !form.clienteNome.trim())}
                className={`w-full text-white border-0 disabled:opacity-50 ${isDay ? 'bg-[#907AD6] hover:bg-[#7D6AC2]' : 'bg-[#264653] hover:bg-[#2d5263]'}`}
              >
                {criando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Agendando...</> : 'Confirmar Agendamento'}
              </Button>
            </div>
          </div>

          {/* Slide up animation */}
          <style jsx>{`
            @keyframes slideUp {
              from { transform: translateY(100%); }
              to { transform: translateY(0); }
            }
          `}</style>
        </div>
      )}

      {/* Toast */}
      {sucessoMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium"
          style={{ background: 'linear-gradient(135deg, #907AD6, #B5838D)' }}>
          <Check className="h-4 w-4" />{sucessoMsg}
        </div>
      )}

      <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={userName} />
      <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />
    </div>
  )
}
