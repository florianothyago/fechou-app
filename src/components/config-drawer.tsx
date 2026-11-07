'use client'

import { useEffect, useState } from 'react'
import {
  Store, Clock, Link2, Copy, Check, Loader2,
  Users, Scissors, Plus, Pencil, Trash2, Sliders,
  ChevronLeft, AlertCircle, Sparkles, X, LogOut,
} from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useSession } from '@/hooks/useSession'
import { requestJson, HttpError } from '@/features/shared/http/request-json'
import { clearSessionCommands } from '@/features/shared/commands/session-command-storage'

// --- Helpers ---
function minutosParaHora(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
function horaParaMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}
function isValidSlug(s: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)
}
function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// --- Types ---
interface Profissional {
  id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number
}
interface UpsellItem {
  id: string; nome: string; preco: number; duracaoMinutos: number; modoComissao: string; valorFixo: number
}
interface ReguaItem {
  id: string; nome: string; percentualA: number; percentualB: number; percentualC: number
}
interface Servico {
  id: string; nome: string; precoBase: number; duracaoMinutos: number
  upsells: UpsellItem[]
  reguas: ReguaItem[]
}

type Section = 'main' | 'conta' | 'profissionais' | 'servicos'

// --- Menu Item ---
function MenuItem({
  icon: Icon, label, subtitle, onClick, isDay,
}: {
  icon: React.ElementType; label: string; subtitle: string; onClick: () => void; isDay: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left ${
        isDay ? 'hover:bg-gray-50 active:bg-gray-100' : 'hover:bg-white/5 active:bg-white/10'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0`}
        style={{
          background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)',
        }}
      >
        <Icon className="h-4.5 w-4.5 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>{label}</p>
        <p className={`text-xs mt-0.5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{subtitle}</p>
      </div>
      <ChevronLeft className={`h-4 w-4 rotate-180 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
    </button>
  )
}

// --- Main Component ---
export function ConfigDrawer({
  open,
  onOpenChange,
  tema = 'day',
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  tema?: 'day' | 'night'
}) {
  const isDay = tema === 'day'
  const [section, setSection] = useState<Section>('main')
  const { user, userName, scope, loading: sessionLoading } = useSession()
  const [logoutPending, setLogoutPending] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

  const handleLogout = async () => {
    if (logoutPending || sessionLoading) return
    setLogoutPending(true)
    setLogoutError(null)
    try {
      await requestJson('/api/auth/logout', value => {
        if (!value || typeof value !== 'object' || (value as {ok?: unknown}).ok !== true) throw new Error('Invalid logout response')
        return true
      }, { method: 'POST' })
      try { if (scope) clearSessionCommands(scope) } finally {
        // Recarregar descarta caches em memória da sessão encerrada.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/login'
      }
    } catch (error) {
      setLogoutError(error instanceof HttpError ? error.message : 'Não foi possível concluir a saída. Tente novamente.')
      setLogoutPending(false)
    }
  }

  // Conta state
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [nome, setNome] = useState('')
  const [slug, setSlug] = useState('')
  const [abertura, setAbertura] = useState('08:00')
  const [fechamento, setFechamento] = useState('20:00')

  // Profissionais state
  const [profissionais, setProfissionais] = useState<Profissional[]>([])
  const [profLoading, setProfLoading] = useState(false)
  const [profModal, setProfModal] = useState(false)
  const [profForm, setProfForm] = useState({ nome: '', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0 })
  const [profEditing, setProfEditing] = useState<string | null>(null)

  // Serviços state
  const [servicos, setServicos] = useState<Servico[]>([])
  const [servLoading, setServLoading] = useState(false)
  const [servModal, setServModal] = useState(false)
  const [servForm, setServForm] = useState({ nome: '', precoBase: 0, duracaoMinutos: 30 })
  const [servEditing, setServEditing] = useState<string | null>(null)
  const [reguaModal, setReguaModal] = useState(false)
  const [reguaForm, setReguaForm] = useState({ nome: '', percentualA: 0, percentualB: 0, percentualC: 0 })
  const [reguaEditing, setReguaEditing] = useState<string | null>(null)
  const [reguaServicoId, setReguaServicoId] = useState('')

  // Upsell state
  const [upsellModal, setUpsellModal] = useState(false)
  const [upsellForm, setUpsellForm] = useState({ nome: '', preco: 0, duracaoMinutos: 15, modoComissao: 'herda', valorFixo: 0 })
  const [upsellServicoId, setUpsellServicoId] = useState('')
  const [expandedServico, setExpandedServico] = useState<string | null>(null)

  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
    isDay
      ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]'
      : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'
  }`

  // Fetch config data
  useEffect(() => {
    if (!open) return
    queueMicrotask(() => {
      setLoading(true)
      fetch('/api/configuracoes')
        .then(r => r.json())
        .then(data => {
          if (data.erro) return
          setNome(data.nome)
          setSlug(data.slug)
          setAbertura(minutosParaHora(data.horaAbertura))
          setFechamento(minutosParaHora(data.horaFechamento))
        })
        .finally(() => setLoading(false))
    })
  }, [open])

  // Fetch profissionais
  const fetchProf = async () => {
    setProfLoading(true)
    try {
      const res = await fetch('/api/profissionais')
      setProfissionais(await res.json())
    } catch { /* */ }
    finally { setProfLoading(false) }
  }

  // Fetch serviços
  const fetchServ = async () => {
    setServLoading(true)
    try {
      const res = await fetch('/api/servicos')
      setServicos(await res.json())
    } catch { /* */ }
    finally { setServLoading(false) }
  }

  // Open section
  const openSection = (s: Section) => {
    setSection(s)
    if (s === 'profissionais') fetchProf()
    if (s === 'servicos') fetchServ()
  }

  const resetSection = () => setSection('main')

  // --- Conta Actions ---
  const linkPublico = typeof window !== 'undefined' ? `${window.location.origin}/${slug}/agendar` : ''
  const copiarLink = async () => {
    await navigator.clipboard.writeText(linkPublico)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const salvarConta = async () => {
    setSalvando(true)
    setSucesso(false)
    try {
      const res = await fetch('/api/configuracoes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome,
          slug: slug.toLowerCase().trim(),
          horaAbertura: horaParaMinutos(abertura),
          horaFechamento: horaParaMinutos(fechamento),
        }),
      })
      const data = await res.json()
      if (data.erro) { alert(data.erro); return }
      setSucesso(true)
      setTimeout(() => setSucesso(false), 3000)
    } catch { alert('Erro ao salvar') }
    finally { setSalvando(false) }
  }

  // --- Profissional Actions ---
  const openProfModal = (p?: Profissional) => {
    if (p) {
      setProfEditing(p.id)
      setProfForm({ nome: p.nome, tipoVinculo: p.tipoVinculo, geraFinanceiro: p.geraFinanceiro, aluguelMensal: p.aluguelMensal })
    } else {
      setProfEditing(null)
      setProfForm({ nome: '', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0 })
    }
    setProfModal(true)
  }

  const saveProf = async () => {
    if (!profForm.nome.trim()) return
    try {
      const url = profEditing ? '/api/profissionais' : '/api/profissionais'
      const method = profEditing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: profEditing, ...profForm }),
      })
      if (res.ok) { setProfModal(false); fetchProf() }
      else { const d = await res.json(); alert(d.erro || 'Erro') }
    } catch { alert('Erro de conexao') }
  }

  const deleteProf = async (id: string) => {
    if (!confirm('Excluir profissional?')) return
    try {
      const res = await fetch(`/api/profissionais?id=${id}`, { method: 'DELETE' })
      if (res.ok) fetchProf()
    } catch { /* */ }
  }

  // --- Serviço Actions ---
  const openServModal = (s?: Servico) => {
    if (s) {
      setServEditing(s.id)
      setServForm({ nome: s.nome, precoBase: s.precoBase, duracaoMinutos: s.duracaoMinutos })
    } else {
      setServEditing(null)
      setServForm({ nome: '', precoBase: 0, duracaoMinutos: 30 })
    }
    setServModal(true)
  }

  const saveServ = async () => {
    if (!servForm.nome.trim()) return
    try {
      const res = await fetch('/api/servicos', {
        method: servEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: servEditing, ...servForm }),
      })
      if (res.ok) { setServModal(false); fetchServ() }
      else { const d = await res.json(); alert(d.erro || 'Erro') }
    } catch { alert('Erro') }
  }

  const deleteServ = async (id: string) => {
    if (!confirm('Excluir servico?')) return
    try {
      const res = await fetch(`/api/servicos?id=${id}`, { method: 'DELETE' })
      if (res.ok) fetchServ()
    } catch { /* */ }
  }

  // --- Régua Actions ---
  const openReguaModal = (servicoId: string, r?: ReguaItem) => {
    setReguaServicoId(servicoId)
    if (r) {
      setReguaEditing(r.id)
      setReguaForm({ nome: r.nome, percentualA: r.percentualA, percentualB: r.percentualB, percentualC: r.percentualC })
    } else {
      setReguaEditing(null)
      setReguaForm({ nome: '', percentualA: 0, percentualB: 0, percentualC: 0 })
    }
    setReguaModal(true)
  }

  const saveRegua = async () => {
    if (!reguaForm.nome.trim()) return
    try {
      const res = await fetch('/api/reguas', {
        method: reguaEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reguaEditing, servicoId: reguaServicoId, ...reguaForm }),
      })
      if (res.ok) { setReguaModal(false); fetchServ() }
      else { const d = await res.json(); alert(d.erro || 'Erro') }
    } catch { alert('Erro') }
  }

  const deleteRegua = async (id: string) => {
    if (!confirm('Excluir regua?')) return
    try {
      const res = await fetch(`/api/reguas?id=${id}&tipo=servico`, { method: 'DELETE' })
      if (res.ok) fetchServ()
    } catch { /* */ }
  }

  // --- Upsell Actions ---
  const openUpsellModal = (servicoId: string) => {
    setUpsellServicoId(servicoId)
    setUpsellForm({ nome: '', preco: 0, duracaoMinutos: 15, modoComissao: 'herda', valorFixo: 0 })
    setUpsellModal(true)
  }

  const saveUpsell = async () => {
    if (!upsellForm.nome.trim() || upsellForm.preco <= 0) return
    try {
      const res = await fetch('/api/servicos/upsell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ servicoId: upsellServicoId, ...upsellForm }),
      })
      if (res.ok) { setUpsellModal(false); fetchServ() }
      else { const d = await res.json(); alert(d.erro || 'Erro') }
    } catch { alert('Erro') }
  }

  const deleteUpsell = async (servicoId: string, adicionalId: string) => {
    if (!confirm('Remover upsell deste servico?')) return
    try {
      const res = await fetch(`/api/servicos/upsell?servicoId=${servicoId}&adicionalId=${adicionalId}`, { method: 'DELETE' })
      if (res.ok) fetchServ()
    } catch { /* */ }
  }

  const slugValido = isValidSlug(slug)
  const horarioValido = horaParaMinutos(fechamento) > horaParaMinutos(abertura)

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) resetSection(); onOpenChange(v) }}>
      <SheetContent
        side="right"
        className={`w-full sm:max-w-md overflow-y-auto p-0 ${
          isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'
        }`}
        style={{ borderLeft: isDay ? '1px solid rgba(0,0,0,0.06)' : '1px solid rgba(255,255,255,0.08)' }}
      >
        {/* ====== MAIN MENU ====== */}
        {section === 'main' && (
          <>
            <SheetHeader className="px-5 pt-6 pb-3">
              <SheetTitle className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                Configuracoes
              </SheetTitle>
            </SheetHeader>

            {/* Area de Conta / Usuario */}
            <div className="px-4 mb-3">
              <div
                className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 border ${
                  isDay
                    ? 'bg-white border-gray-200/80 shadow-xs'
                    : 'bg-[#252830] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{
                      background: isDay
                        ? 'linear-gradient(135deg, #907AD6, #B5838D)'
                        : 'linear-gradient(135deg, #264653, #907AD6)',
                    }}
                  >
                    {(user?.nome || userName || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isDay ? 'text-gray-900' : 'text-white'
                      }`}
                    >
                      {user?.nome || userName || 'Usuario'}
                    </p>
                    {user?.email && (
                      <p
                        className={`text-xs truncate ${
                          isDay ? 'text-gray-400' : 'text-gray-400'
                        }`}
                      >
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  disabled={logoutPending || sessionLoading}
                  aria-label="Sair"
                  title="Sair da conta"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer border-0 ${
                    isDay
                      ? 'bg-red-50 text-red-600 hover:bg-red-100 active:bg-red-200'
                      : 'bg-red-950/40 text-red-300 hover:bg-red-900/50 active:bg-red-900/70'
                  }`}
                >
                  <LogOut className="h-4 w-4" />
                  <span>{logoutPending ? 'Saindo…' : 'Sair'}</span>
                </button>
              </div>
            </div>

            {logoutError && <p role="alert" className="px-4 text-sm text-red-600">{logoutError}</p>}
            <div className="px-4 space-y-1 pb-8">
              <MenuItem icon={Store} label="Dados da Conta" subtitle="Nome, slug e horarios do salao" onClick={() => openSection('conta')} isDay={isDay} />
              <MenuItem icon={Users} label="Profissionais" subtitle="Cadastro e tipos de vinculo" onClick={() => openSection('profissionais')} isDay={isDay} />
              <MenuItem icon={Scissors} label="Servicos" subtitle="Servicos, upsells e precos" onClick={() => openSection('servicos')} isDay={isDay} />
              <MenuItem icon={Sliders} label="Reguas de Comissao" subtitle="Gerenciar dentro de cada servico" onClick={() => openSection('servicos')} isDay={isDay} />
            </div>
          </>
        )}

        {/* ====== CONTA ====== */}
        {section === 'conta' && (
          <>
            <SheetHeader className="px-5 pt-6 pb-2">
              <button onClick={resetSection} className={`flex items-center gap-1 mb-1 ${isDay ? 'text-gray-400 hover:text-gray-600' : 'text-gray-500 hover:text-gray-300'}`}>
                <ChevronLeft className="h-4 w-4" />
                <span className="text-xs font-medium">Voltar</span>
              </button>
              <SheetTitle className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                Dados da Conta
              </SheetTitle>
            </SheetHeader>
            <div className="px-5 pb-8 space-y-5">
              {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[#907AD6]" /></div>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Nome do Salao</label>
                      <input type="text" value={nome} onChange={e => setNome(e.target.value)} className={inputClass} />
                    </div>
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Slug (URL)</label>
                      <input
                        type="text" value={slug}
                        onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        className={`${inputClass} ${!slugValido ? (isDay ? 'border-red-300' : 'border-red-500/50') : ''}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Link2 className={`h-3.5 w-3.5 ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`} />
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Link de Agendamento</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`flex-1 px-3 py-2.5 rounded-xl text-xs font-medium truncate ${isDay ? 'bg-[#907AD6]/5 border border-[#907AD6]/20 text-[#907AD6]' : 'bg-[#907AD6]/10 border border-[#907AD6]/30 text-[#907AD6]'}`}>
                        {linkPublico}
                      </div>
                      <button onClick={copiarLink} className="shrink-0 p-2.5 rounded-xl bg-[#907AD6] text-white hover:bg-[#7D6AC2] transition-colors">
                        {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Clock className={`h-3.5 w-3.5 ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`} />
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Horario de Funcionamento</label>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Abertura</label>
                        <input type="time" value={abertura} onChange={e => setAbertura(e.target.value)} className={inputClass} />
                      </div>
                      <div className="space-y-1">
                        <label className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Fechamento</label>
                        <input type="time" value={fechamento} onChange={e => setFechamento(e.target.value)} className={inputClass} />
                      </div>
                    </div>
                    {!horarioValido && <p className="text-xs text-red-500">Fechamento deve ser depois da abertura</p>}
                  </div>

                  <button
                    onClick={salvarConta}
                    disabled={!nome.trim() || !slugValido || !horarioValido || salvando}
                    className="w-full py-3 bg-[#907AD6] text-white rounded-xl font-bold text-sm hover:bg-[#7D6AC2] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {salvando ? <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</> : sucesso ? <><Check className="h-4 w-4" /> Salvo!</> : 'Salvar'}
                  </button>
                </>
              )}
            </div>
          </>
        )}

        {/* ====== PROFISSIONAIS ====== */}
        {section === 'profissionais' && (
          <>
            <SheetHeader className="px-5 pt-6 pb-2">
              <button onClick={resetSection} className={`flex items-center gap-1 mb-1 ${isDay ? 'text-gray-400 hover:text-gray-600' : 'text-gray-500 hover:text-gray-300'}`}>
                <ChevronLeft className="h-4 w-4" />
                <span className="text-xs font-medium">Voltar</span>
              </button>
              <div className="flex items-center justify-between">
                <SheetTitle className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                  Profissionais
                </SheetTitle>
                <Button size="sm" onClick={() => openProfModal()} className="h-8 text-xs font-medium text-white border-0 rounded-lg gap-1 bg-[#907AD6] hover:bg-[#7D6AC2]">
                  <Plus className="h-3.5 w-3.5" /> Novo
                </Button>
              </div>
            </SheetHeader>
            <div className="px-4 pb-8 space-y-2">
              {profLoading ? (
                <div className="space-y-2 py-4">{[1,2,3].map(i => <div key={i} className={`h-14 rounded-xl ${isDay ? 'bg-gray-100' : 'bg-white/5'} animate-pulse`} />)}</div>
              ) : profissionais.length === 0 ? (
                <div className="text-center py-8">
                  <Users className={`h-8 w-8 mx-auto mb-2 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
                  <p className={`text-sm ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhum profissional cadastrado</p>
                </div>
              ) : (
                profissionais.map(p => (
                  <div key={p.id} className={`flex items-center gap-3 p-3 rounded-xl ${isDay ? 'bg-white shadow-sm' : 'bg-[#252830]'}`}>
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ background: 'linear-gradient(135deg, #907AD6, #B5838D)' }}
                    >
                      {p.nome.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>{p.nome}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 border-0 ${isDay ? 'bg-[#907AD6]/10 text-[#907AD6]' : 'bg-[#907AD6]/20 text-[#907AD6]'}`}>
                          {p.tipoVinculo}
                        </Badge>
                        {!p.geraFinanceiro && (
                          <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 border-0 ${isDay ? 'bg-gray-100 text-gray-500' : 'bg-white/10 text-gray-400'}`}>
                            sem financeiro
                          </Badge>
                        )}
                      </div>
                    </div>
                    <button onClick={() => openProfModal(p)} className={`p-2 rounded-lg ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
                      <Pencil className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                    </button>
                    <button onClick={() => deleteProf(p.id)} className={`p-2 rounded-lg ${isDay ? 'hover:bg-red-50' : 'hover:bg-red-900/20'}`}>
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Profissional Modal */}
            {profModal && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
                <div className="absolute inset-0 bg-black/50" onClick={() => setProfModal(false)} />
                <div className={`relative w-full sm:max-w-md mx-4 mb-4 sm:mb-0 rounded-2xl p-5 space-y-4 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {profEditing ? 'Editar' : 'Novo'} Profissional
                    </h3>
                    <button onClick={() => setProfModal(false)}><X className={`h-5 w-5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></button>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Nome</label>
                      <input type="text" value={profForm.nome} onChange={e => setProfForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} autoFocus />
                    </div>
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Tipo de Vinculo</label>
                      <select
                        value={profForm.tipoVinculo}
                        onChange={e => setProfForm(p => ({ ...p, tipoVinculo: e.target.value }))}
                        className={inputClass}
                      >
                        <option value="comissionada">Comissionada</option>
                        <option value="aluguel">Aluguel</option>
                        <option value="fixo">Fixo</option>
                        <option value="estagiario">Estagiario</option>
                        <option value="sublocada">Sublocada</option>
                      </select>
                    </div>
                    {profForm.tipoVinculo === 'aluguel' && (
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Aluguel Mensal (R$)</label>
                        <input type="number" value={profForm.aluguelMensal} onChange={e => setProfForm(p => ({ ...p, aluguelMensal: Number(e.target.value) }))} className={inputClass} />
                      </div>
                    )}
                    <label className={`flex items-center gap-2 text-sm cursor-pointer ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>
                      <input
                        type="checkbox"
                        checked={profForm.geraFinanceiro}
                        onChange={e => setProfForm(p => ({ ...p, geraFinanceiro: e.target.checked }))}
                        className="rounded"
                      />
                      Gera financeiro
                    </label>
                  </div>
                  <Button onClick={saveProf} disabled={!profForm.nome.trim()} className="w-full bg-[#907AD6] text-white border-0 hover:bg-[#7D6AC2]">
                    {profEditing ? 'Salvar' : 'Cadastrar'}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ====== SERVIÇOS ====== */}
        {section === 'servicos' && (
          <>
            <SheetHeader className="px-5 pt-6 pb-2">
              <button onClick={resetSection} className={`flex items-center gap-1 mb-1 ${isDay ? 'text-gray-400 hover:text-gray-600' : 'text-gray-500 hover:text-gray-300'}`}>
                <ChevronLeft className="h-4 w-4" />
                <span className="text-xs font-medium">Voltar</span>
              </button>
              <div className="flex items-center justify-between">
                <SheetTitle className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                  Servicos
                </SheetTitle>
                <Button size="sm" onClick={() => openServModal()} className="h-8 text-xs font-medium text-white border-0 rounded-lg gap-1 bg-[#907AD6] hover:bg-[#7D6AC2]">
                  <Plus className="h-3.5 w-3.5" /> Novo
                </Button>
              </div>
            </SheetHeader>
            <div className="px-4 pb-8 space-y-3">
              {servLoading ? (
                <div className="space-y-2 py-4">{[1,2,3].map(i => <div key={i} className={`h-20 rounded-xl ${isDay ? 'bg-gray-100' : 'bg-white/5'} animate-pulse`} />)}</div>
              ) : servicos.length === 0 ? (
                <div className="text-center py-8">
                  <Scissors className={`h-8 w-8 mx-auto mb-2 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
                  <p className={`text-sm ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhum servico cadastrado</p>
                </div>
              ) : (
                servicos.map(s => {
                  const isExp = expandedServico === s.id
                  return (
                  <div key={s.id} className={`rounded-xl overflow-hidden ${isDay ? 'bg-white shadow-sm' : 'bg-[#252830]'}`}>
                    <div className="flex items-center gap-3 p-3 cursor-pointer" onClick={() => setExpandedServico(isExp ? null : s.id)}>
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: 'linear-gradient(135deg, #907AD6, #B5838D)' }}
                      >
                        <Scissors className="h-4 w-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>{s.nome}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-xs font-medium ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`}>{fmt(s.precoBase)}</span>
                          <span className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{s.duracaoMinutos}min</span>
                          {s.upsells.length > 0 && <span className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>&middot; {s.upsells.length} upsell(s)</span>}
                          {s.reguas.length > 0 && <span className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>&middot; {s.reguas.length} regua(s)</span>}
                        </div>
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); openServModal(s) }} className={`p-2 rounded-lg ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
                        <Pencil className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); deleteServ(s.id) }} className={`p-2 rounded-lg ${isDay ? 'hover:bg-red-50' : 'hover:bg-red-900/20'}`}>
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </button>
                    </div>

                    {/* Expanded: Upsells + Reguas */}
                    {isExp && (
                      <div className={`px-3 pb-3 space-y-3 border-t ${isDay ? 'border-gray-100' : 'border-white/5'}`}>
                        {/* Upsells */}
                        <div className="pt-3">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1.5">
                              <Sparkles className={`h-3 w-3 ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`} />
                              <span className={`text-[10px] font-semibold uppercase tracking-wide ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Upsells</span>
                            </div>
                            <button
                              onClick={() => openUpsellModal(s.id)}
                              className={`flex items-center gap-1 text-[11px] font-medium ${isDay ? 'text-[#907AD6] hover:text-[#7D6AC2]' : 'text-[#907AD6] hover:text-[#B5838D]'}`}
                            >
                              <Plus className="h-3 w-3" /> Adicionar
                            </button>
                          </div>
                          {s.upsells.length > 0 ? (
                            <div className="space-y-1.5">
                              {s.upsells.map((u) => (
                                <div key={u.id} className={`flex items-center justify-between p-2.5 rounded-lg ${isDay ? 'bg-gray-50' : 'bg-white/5'}`}>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Badge variant="secondary" className={`text-[10px] border-0 shrink-0 ${isDay ? 'bg-[#907AD6]/10 text-[#907AD6]' : 'bg-[#907AD6]/20 text-[#907AD6]'}`}>+{fmt(u.preco)}</Badge>
                                    <span className={`text-sm truncate ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>{u.nome}</span>
                                    <span className={`text-[10px] shrink-0 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{u.duracaoMinutos}min</span>
                                  </div>
                                  <button onClick={() => deleteUpsell(s.id, u.id)} className="p-1 shrink-0">
                                    <X className="h-3.5 w-3.5 text-red-400" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className={`text-xs py-2 text-center ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhum upsell cadastrado</p>
                          )}
                        </div>

                        {/* Réguas */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1.5">
                              <Sliders className={`h-3 w-3 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                              <span className={`text-[10px] font-semibold uppercase tracking-wide ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Reguas</span>
                            </div>
                            <button
                              onClick={() => openReguaModal(s.id)}
                              className={`flex items-center gap-1 text-[11px] font-medium ${isDay ? 'text-[#907AD6] hover:text-[#7D6AC2]' : 'text-[#907AD6] hover:text-[#B5838D]'}`}
                            >
                              <Sparkles className="h-3 w-3" /> Nova Regua
                            </button>
                          </div>
                          {s.reguas.length > 0 ? (
                            <div className="space-y-1.5">
                              {s.reguas.map(r => (
                                <div key={r.id} className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg ${isDay ? 'bg-gray-50' : 'bg-white/[0.03]'}`}>
                                  <div className="flex items-center gap-2">
                                    <span className={`text-xs font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>{r.nome}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className={`text-[10px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                                      A:{r.percentualA}% B:{r.percentualB}% C:{r.percentualC}%
                                    </span>
                                    <button onClick={() => deleteRegua(r.id)} className="p-1"><Trash2 className="h-3 w-3 text-red-400" /></button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className={`text-xs py-2 text-center ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhuma regua cadastrada</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  )
                })
              )}
            </div>

            {/* Serviço Modal */}
            {servModal && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
                <div className="absolute inset-0 bg-black/50" onClick={() => setServModal(false)} />
                <div className={`relative w-full sm:max-w-md mx-4 mb-4 sm:mb-0 rounded-2xl p-5 space-y-4 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {servEditing ? 'Editar' : 'Novo'} Servico
                    </h3>
                    <button onClick={() => setServModal(false)}><X className={`h-5 w-5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></button>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Nome</label>
                      <input type="text" value={servForm.nome} onChange={e => setServForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} autoFocus />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Preco Base (R$)</label>
                        <input type="number" value={servForm.precoBase} onChange={e => setServForm(p => ({ ...p, precoBase: Number(e.target.value) }))} className={inputClass} step="0.01" />
                      </div>
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Duracao (min)</label>
                        <input type="number" value={servForm.duracaoMinutos} onChange={e => setServForm(p => ({ ...p, duracaoMinutos: Number(e.target.value) }))} className={inputClass} step="5" />
                      </div>
                    </div>
                  </div>
                  <Button onClick={saveServ} disabled={!servForm.nome.trim()} className="w-full bg-[#907AD6] text-white border-0 hover:bg-[#7D6AC2]">
                    {servEditing ? 'Salvar' : 'Cadastrar'}
                  </Button>
                </div>
              </div>
            )}

            {/* Régua Modal */}
            {reguaModal && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
                <div className="absolute inset-0 bg-black/50" onClick={() => setReguaModal(false)} />
                <div className={`relative w-full sm:max-w-md mx-4 mb-4 sm:mb-0 rounded-2xl p-5 space-y-4 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {reguaEditing ? 'Editar' : 'Nova'} Regua de Comissao
                    </h3>
                    <button onClick={() => setReguaModal(false)}><X className={`h-5 w-5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></button>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Nome da Regua</label>
                      <input type="text" value={reguaForm.nome} onChange={e => setReguaForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} placeholder="ex: Promocao, Padrao, VIP" autoFocus />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className={`text-[11px] font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Fatia A (%)</label>
                        <input type="number" value={reguaForm.percentualA} onChange={e => setReguaForm(p => ({ ...p, percentualA: Number(e.target.value) }))} className={inputClass} />
                      </div>
                      <div className="space-y-1">
                        <label className={`text-[11px] font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Fatia B (%)</label>
                        <input type="number" value={reguaForm.percentualB} onChange={e => setReguaForm(p => ({ ...p, percentualB: Number(e.target.value) }))} className={inputClass} />
                      </div>
                      <div className="space-y-1">
                        <label className={`text-[11px] font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Fatia C (%)</label>
                        <input type="number" value={reguaForm.percentualC} onChange={e => setReguaForm(p => ({ ...p, percentualC: Number(e.target.value) }))} className={inputClass} />
                      </div>
                    </div>
                    <div className={`p-3 rounded-xl text-xs space-y-1 ${isDay ? 'bg-[#907AD6]/5 text-gray-500' : 'bg-[#907AD6]/10 text-gray-400'}`}>
                      <p><b>A</b> = Salao (absorve taxa maquininha)</p>
                      <p><b>B</b> = Produto / Insumo</p>
                      <p><b>C</b> = Execucao (profissional)</p>
                    </div>
                  </div>
                  <Button onClick={saveRegua} disabled={!reguaForm.nome.trim()} className="w-full bg-[#907AD6] text-white border-0 hover:bg-[#7D6AC2]">
                    {reguaEditing ? 'Salvar' : 'Criar Regua'}
                  </Button>
                </div>
              </div>
            )}
            {/* Upsell Modal */}
            {upsellModal && (
              <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
                <div className="absolute inset-0 bg-black/50" onClick={() => setUpsellModal(false)} />
                <div className={`relative w-full sm:max-w-md mx-4 mb-4 sm:mb-0 rounded-2xl p-5 space-y-4 ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`text-base font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>Novo Upsell</h3>
                    <button onClick={() => setUpsellModal(false)}><X className={`h-5 w-5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></button>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Nome</label>
                      <input type="text" value={upsellForm.nome} onChange={e => setUpsellForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} placeholder="Ex: Encapsulada" autoFocus />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Preco (R$)</label>
                        <input type="number" value={upsellForm.preco || ''} onChange={e => setUpsellForm(p => ({ ...p, preco: Number(e.target.value) || 0 }))} className={inputClass} step="0.01" />
                      </div>
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Tempo extra (min)</label>
                        <input type="number" value={upsellForm.duracaoMinutos || ''} onChange={e => setUpsellForm(p => ({ ...p, duracaoMinutos: Number(e.target.value) || 0 }))} className={inputClass} step="5" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Modo Comissao</label>
                      <select value={upsellForm.modoComissao} onChange={e => setUpsellForm(p => ({ ...p, modoComissao: e.target.value }))} className={inputClass}>
                        <option value="herda">Herda do servico principal</option>
                        <option value="fixo">Valor fixo p/ executante</option>
                      </select>
                    </div>
                    {upsellForm.modoComissao === 'fixo' && (
                      <div className="space-y-1">
                        <label className={`text-xs font-medium ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Valor Fixo p/ Executante (R$)</label>
                        <input type="number" value={upsellForm.valorFixo || ''} onChange={e => setUpsellForm(p => ({ ...p, valorFixo: Number(e.target.value) || 0 }))} className={inputClass} step="0.01" />
                      </div>
                    )}
                  </div>
                  <Button onClick={saveUpsell} disabled={!upsellForm.nome.trim() || upsellForm.preco <= 0} className="w-full bg-[#907AD6] text-white border-0 hover:bg-[#7D6AC2]">
                    Criar Upsell
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
