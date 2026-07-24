'use client'

import { useEffect, useState, useCallback } from 'react'
import { useTema } from '@/hooks/useTema'
import {
  ArrowLeft, Plus, Pencil, Trash2, Users, Scissors, Loader2, Check, AlertCircle,
  Moon, Sun, ChevronDown, ChevronUp, Sparkles, Sliders, X, KeyRound,
} from 'lucide-react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { BottomNav } from '@/components/bottom-nav'
import { useSession } from '@/hooks/useSession'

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

type Tab = 'profissionais' | 'servicos'
type ModalType = 'profissional' | 'servico' | 'upsell' | 'regua' | null

function fmt(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }

export default function CadastrosPage() {
  const { tema, toggleTema, isDay } = useTema()
  const { userName } = useSession()
  const [tab, setTab] = useState<Tab>('profissionais')
  const [profissionais, setProfissionais] = useState<Profissional[]>([])
  const [servicos, setServicos] = useState<Servico[]>([])
  const [loading, setLoading] = useState(true)
  const [sucessoMsg, setSucessoMsg] = useState<string | null>(null)

  // Modal state
  const [modalType, setModalType] = useState<ModalType>(null)
  const [modalAberto, setModalAberto] = useState(false)
  const [editando, setEditando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [formErrors, setFormErrors] = useState<string[]>([])
  const [contextServicoId, setContextServicoId] = useState<string>('') // para upsell/regua

  // Forms
  const [profForm, setProfForm] = useState({ id: '', nome: '', tipoVinculo: 'comissionada', aluguelMensal: '' })
  const [servForm, setServForm] = useState({ id: '', nome: '', precoBase: '', duracaoMinutos: '60' })
  const [upsellForm, setUpsellForm] = useState({ id: '', nome: '', preco: '', duracaoMinutos: '15', modoComissao: 'herda', valorFixo: '' })
  const [regForm, setRegForm] = useState({ id: '', nome: '', percentualA: '20', percentualB: '20', percentualC: '60' })

  const [expandedServico, setExpandedServico] = useState<string | null>(null)

  // Criar acesso profissional
  const [acessoDialogAberto, setAcessoDialogAberto] = useState(false)
  const [acessoProfId, setAcessoProfId] = useState('')
  const [acessoProfNome, setAcessoProfNome] = useState('')
  const [acessoEmail, setAcessoEmail] = useState('')
  const [acessoSenha, setAcessoSenha] = useState('')
  const [acessoSalvando, setAcessoSalvando] = useState(false)
  const [acessoErro, setAcessoErro] = useState('')

  const abrirCriarAcesso = (p: Profissional) => {
    setAcessoProfId(p.id)
    setAcessoProfNome(p.nome)
    setAcessoEmail('')
    setAcessoSenha('')
    setAcessoErro('')
    setAcessoDialogAberto(true)
  }

  const criarAcesso = async () => {
    setAcessoErro('')
    if (!acessoEmail || !acessoSenha) { setAcessoErro('Preencha email e senha'); return }
    if (acessoSenha.length < 6) { setAcessoErro('Senha deve ter pelo menos 6 caracteres'); return }
    setAcessoSalvando(true)
    try {
      const res = await fetch('/api/profissionais/criar-acesso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profissionalId: acessoProfId, email: acessoEmail, senha: acessoSenha }),
      })
      const data = await res.json()
      if (res.ok) {
        setAcessoDialogAberto(false)
        setSucessoMsg(`Acesso criado para ${acessoProfNome}! Email: ${acessoEmail}`)
        setTimeout(() => setSucessoMsg(null), 4000)
      } else {
        setAcessoErro(data.erro || 'Erro ao criar acesso')
      }
    } catch { setAcessoErro('Erro de conexao') }
    finally { setAcessoSalvando(false) }
  }

  const accentText = isDay ? 'text-[#F28482]' : 'text-[#5BA4C9]'
  const accentBg = isDay ? 'bg-[#F28482]' : 'bg-[#264653]'
  const accentBgSoft = isDay ? 'bg-[#F28482]/10' : 'bg-[#264653]/20'
  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]' : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'}`
  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'

  const fetchAll = useCallback(async () => {
    try {
      const [pRes, sRes] = await Promise.all([fetch('/api/profissionais'), fetch('/api/servicos')])
      const [pData, sData] = await Promise.all([pRes.json(), sRes.json()])
      setProfissionais(pData)
      setServicos(sData)
    } catch (err) { console.error(err) } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void fetchAll())
  }, [fetchAll])

  const mostrarSucesso = (msg: string) => { setSucessoMsg(msg); setTimeout(() => setSucessoMsg(null), 3000) }
  const openModal = (type: ModalType) => { setModalType(type); setEditando(false); setFormErrors([]); setModalAberto(true) }
  const closeModal = () => { setModalAberto(false); setModalType(null) }

  // =================== PROFISSIONAIS ===================
  const salvarProfissional = async () => {
    if (!profForm.nome.trim()) { setFormErrors(['Nome obrigatorio']); return }
    setSalvando(true)
    try {
      const method = editando ? 'PUT' : 'POST'
      const body = editando
        ? { id: profForm.id, nome: profForm.nome, tipoVinculo: profForm.tipoVinculo, aluguelMensal: profForm.aluguelMensal }
        : { nome: profForm.nome, tipoVinculo: profForm.tipoVinculo, aluguelMensal: Number(profForm.aluguelMensal) || 0 }
      const res = await fetch('/api/profissionais', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) { closeModal(); mostrarSucesso(editando ? 'Profissional atualizado' : 'Profissional criado'); await fetchAll() }
      else { const d = await res.json(); setFormErrors([d.erro]) }
    } catch { setFormErrors(['Erro de conexao']) } finally { setSalvando(false) }
  }

  const abrirNovoProfissional = () => { setProfForm({ id: '', nome: '', tipoVinculo: 'comissionada', aluguelMensal: '' }); openModal('profissional') }
  const abrirEditarProfissional = (p: Profissional) => { setProfForm({ id: p.id, nome: p.nome, tipoVinculo: p.tipoVinculo, aluguelMensal: p.aluguelMensal ? String(p.aluguelMensal) : '' }); setEditando(true); openModal('profissional') }
  const deletarProfissional = async (id: string, nome: string) => {
    if (!confirm(`Desativar "${nome}"?`)) return
    const res = await fetch(`/api/profissionais?id=${id}`, { method: 'DELETE' })
    const d = await res.json()
    if (res.ok) { mostrarSucesso('Profissional desativado'); await fetchAll() } else alert(d.erro)
  }

  // =================== SERVICOS ===================
  const salvarServico = async () => {
    const errors: string[] = []
    if (!servForm.nome.trim()) errors.push('Nome obrigatorio')
    if (Number(servForm.precoBase) <= 0) errors.push('Preco deve ser maior que zero')
    if (Number(servForm.duracaoMinutos) <= 0) errors.push('Duracao deve ser maior que zero')
    if (errors.length > 0) { setFormErrors(errors); return }
    setSalvando(true)
    try {
      const method = editando ? 'PUT' : 'POST'
      const body = editando
        ? { id: servForm.id, nome: servForm.nome, precoBase: Number(servForm.precoBase), duracaoMinutos: Number(servForm.duracaoMinutos) }
        : { nome: servForm.nome, precoBase: Number(servForm.precoBase), duracaoMinutos: Number(servForm.duracaoMinutos) }
      const res = await fetch('/api/servicos', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) { closeModal(); mostrarSucesso(editando ? 'Servico atualizado' : 'Servico criado'); await fetchAll() }
      else { const d = await res.json(); setFormErrors([d.erro]) }
    } catch { setFormErrors(['Erro de conexao']) } finally { setSalvando(false) }
  }

  const abrirNovoServico = () => { setServForm({ id: '', nome: '', precoBase: '', duracaoMinutos: '60' }); openModal('servico') }
  const abrirEditarServico = (s: Servico) => { setServForm({ id: s.id, nome: s.nome, precoBase: String(s.precoBase), duracaoMinutos: String(s.duracaoMinutos) }); setEditando(true); openModal('servico') }
  const deletarServico = async (id: string, nome: string) => {
    if (!confirm(`Desativar "${nome}"?`)) return
    const res = await fetch(`/api/servicos?id=${id}`, { method: 'DELETE' })
    if (res.ok) { mostrarSucesso('Servico desativado'); await fetchAll() } else alert('Erro ao desativar')
  }

  // =================== UPSELLS ===================
  const salvarUpsell = async () => {
    const errors: string[] = []
    if (!upsellForm.nome.trim()) errors.push('Nome obrigatorio')
    if (Number(upsellForm.preco) <= 0) errors.push('Preco deve ser maior que zero')
    if (errors.length > 0) { setFormErrors(errors); return }
    setSalvando(true)
    try {
      const res = await fetch('/api/servicos/upsell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          servicoId: contextServicoId,
          nome: upsellForm.nome, preco: Number(upsellForm.preco),
          duracaoMinutos: Number(upsellForm.duracaoMinutos),
          modoComissao: upsellForm.modoComissao,
          valorFixo: Number(upsellForm.valorFixo) || 0,
        }),
      })
      if (res.ok) { closeModal(); mostrarSucesso('Upsell criado'); await fetchAll() }
      else { const d = await res.json(); setFormErrors([d.erro]) }
    } catch { setFormErrors(['Erro de conexao']) } finally { setSalvando(false) }
  }

  const abrirNovoUpsell = (servicoId: string) => {
    setContextServicoId(servicoId)
    setUpsellForm({ id: '', nome: '', preco: '', duracaoMinutos: '15', modoComissao: 'herda', valorFixo: '' })
    openModal('upsell')
  }

  const desvincularUpsell = async (servicoId: string, adicionalId: string, nome: string) => {
    if (!confirm(`Remover "${nome}" deste servico?`)) return
    const res = await fetch(`/api/servicos/upsell?servicoId=${servicoId}&adicionalId=${adicionalId}`, { method: 'DELETE' })
    if (res.ok) { mostrarSucesso('Upsell removido'); await fetchAll() } else alert('Erro ao remover')
  }

  // =================== REGUAS ===================
  const salvarRegua = async () => {
    const errors: string[] = []
    if (!regForm.nome.trim()) errors.push('Nome obrigatorio')
    if ((Number(regForm.percentualA) || 0) + (Number(regForm.percentualB) || 0) + (Number(regForm.percentualC) || 0) !== 100) errors.push('Soma deve ser 100%')
    if (errors.length > 0) { setFormErrors(errors); return }
    setSalvando(true)
    try {
      const res = await fetch('/api/reguas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'servico', tipoId: contextServicoId,
          nome: regForm.nome, percentualA: Number(regForm.percentualA), percentualB: Number(regForm.percentualB), percentualC: Number(regForm.percentualC),
        }),
      })
      if (res.ok) { closeModal(); mostrarSucesso('Regua criada'); await fetchAll() }
      else { const d = await res.json(); setFormErrors([d.erro]) }
    } catch { setFormErrors(['Erro de conexao']) } finally { setSalvando(false) }
  }

  const abrirNovaRegua = (servicoId: string) => {
    setContextServicoId(servicoId)
    setRegForm({ id: '', nome: '', percentualA: '20', percentualB: '20', percentualC: '60' })
    openModal('regua')
  }

  const deletarRegua = async (id: string, nome: string) => {
    if (!confirm(`Excluir regua "${nome}"?`)) return
    const res = await fetch(`/api/reguas?id=${id}&tipo=servico`, { method: 'DELETE' })
    if (res.ok) { mostrarSucesso('Regua excluida'); await fetchAll() } else alert('Erro ao excluir')
  }

  // =================== MODAL SALVAR ===================
  const salvar = () => {
    switch (modalType) {
      case 'profissional': return salvarProfissional()
      case 'servico': return salvarServico()
      case 'upsell': return salvarUpsell()
      case 'regua': return salvarRegua()
    }
  }

  const modalTitle = modalType === 'profissional' ? 'Profissional'
    : modalType === 'servico' ? 'Servico'
    : modalType === 'upsell' ? 'Upsell'
    : modalType === 'regua' ? 'Regua de Comissao' : ''

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md border-b transition-colors duration-500"
        style={{ borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)', backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)' }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className={`p-2 rounded-xl transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
              <ArrowLeft className={`h-5 w-5 ${isDay ? 'text-gray-600' : 'text-gray-300'}`} />
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm"
                style={{ background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)' }}>F</div>
              <div>
                <h1 className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>Cadastros</h1>
                <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Gerenciar dados do salao</p>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggleTema} className={`rounded-full h-9 w-9 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
            {isDay ? <Moon className="h-4 w-4 text-gray-500" /> : <Sun className="h-4 w-4 text-[#5BA4C9]" />}
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5 pb-20">
        {/* Tabs */}
        <div className="flex gap-2">
          <button onClick={() => setTab('profissionais')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              tab === 'profissionais'
                ? (isDay ? 'bg-[#F28482] text-white shadow-sm' : 'bg-[#264653] text-white shadow-sm')
                : (isDay ? 'bg-white text-gray-600 hover:bg-gray-50' : 'bg-[#252830] text-gray-400 hover:bg-white/10')
            }`}>
            <Users className="h-4 w-4" />Profissionais
            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 border-0 ${tab === 'profissionais' ? 'bg-white/20 text-white' : (isDay ? 'bg-gray-100 text-gray-500' : 'bg-white/10 text-gray-500')}`}>{profissionais.length}</Badge>
          </button>
          <button onClick={() => setTab('servicos')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              tab === 'servicos'
                ? (isDay ? 'bg-[#F28482] text-white shadow-sm' : 'bg-[#264653] text-white shadow-sm')
                : (isDay ? 'bg-white text-gray-600 hover:bg-gray-50' : 'bg-[#252830] text-gray-400 hover:bg-white/10')
            }`}>
            <Scissors className="h-4 w-4" />Servicos
            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 border-0 ${tab === 'servicos' ? 'bg-white/20 text-white' : (isDay ? 'bg-gray-100 text-gray-500' : 'bg-white/10 text-gray-500')}`}>{servicos.length}</Badge>
          </button>
        </div>

        {/* ============ TAB: PROFISSIONAIS ============ */}
        {tab === 'profissionais' && (
          <Card className={`border-0 shadow-sm ${cardBg}`}>
            <CardHeader className="pb-2 pt-4 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className={`text-base font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>Profissionais</CardTitle>
                <Button size="sm" className={`h-8 text-xs font-medium text-white border-0 rounded-lg ${accentBg} hover:opacity-90`} onClick={abrirNovoProfissional}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Novo
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {loading ? <div className="space-y-2"><Skeleton className="h-14 w-full rounded-xl" /><Skeleton className="h-14 w-full rounded-xl" /></div>
              : profissionais.length > 0 ? (
                <div className="space-y-2">{profissionais.map((p) => (
                  <div key={p.id} className={`flex items-center justify-between p-3 rounded-xl ${isDay ? 'bg-gray-50' : 'bg-white/5'}`}>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ background: p.tipoVinculo === 'comissionada' ? (isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)') : 'linear-gradient(135deg, #6B7280, #9CA3AF)' }}>
                        {p.nome.charAt(0)}
                      </div>
                      <div>
                        <p className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>{p.nome}</p>
                        <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                          {p.tipoVinculo === 'comissionada' ? 'Comissionada' : `Sublocada - ${fmt(p.aluguelMensal)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${isDay ? 'hover:bg-blue-50' : 'hover:bg-blue-500/10'}`} onClick={() => abrirCriarAcesso(p)} title="Criar acesso ao sistema"><KeyRound className={`h-3.5 w-3.5 ${isDay ? 'text-blue-400' : 'text-blue-400'}`} /></Button>
                      <Badge variant="secondary" className={`text-[10px] border-0 ${p.geraFinanceiro ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {p.geraFinanceiro ? 'Gera financeiro' : 'Nao gera'}
                      </Badge>
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`} onClick={() => abrirEditarProfissional(p)}><Pencil className={`h-3.5 w-3.5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></Button>
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${isDay ? 'hover:bg-red-50' : 'hover:bg-red-500/10'}`} onClick={() => deletarProfissional(p.id, p.nome)}><Trash2 className="h-3.5 w-3.5 text-red-400" /></Button>
                    </div>
                  </div>
                ))}</div>
              ) : <p className={`text-sm text-center py-8 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhum profissional cadastrado</p>}
            </CardContent>
          </Card>
        )}

        {/* ============ TAB: SERVICOS ============ */}
        {tab === 'servicos' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" className={`h-8 text-xs font-medium text-white border-0 rounded-lg ${accentBg} hover:opacity-90`} onClick={abrirNovoServico}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Novo Servico
              </Button>
            </div>
            {loading ? <><Skeleton className="h-20 w-full rounded-xl" /><Skeleton className="h-20 w-full rounded-xl" /></>
            : servicos.map((s) => {
              const isExpanded = expandedServico === s.id
                return (
                <Card key={s.id} className={`border-0 shadow-sm ${cardBg} overflow-hidden`}>
                  {/* Servico Header - clicavel para expandir */}
                  <div className="flex items-center justify-between p-4 cursor-pointer" onClick={() => setExpandedServico(isExpanded ? null : s.id)}>
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`p-2 rounded-lg ${accentBgSoft}`}><Scissors className={`h-4 w-4 ${accentText}`} /></div>
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>{s.nome}</p>
                        <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                          {fmt(s.precoBase)} &middot; {s.duracaoMinutos}min
                          {s.upsells.length > 0 && <span className="ml-2">&middot; {s.upsells.length} upsell(s)</span>}
                          {s.reguas.length > 0 && <span className="ml-1">&middot; {s.reguas.length} regua(s)</span>}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`} onClick={(e) => { e.stopPropagation(); abrirEditarServico(s) }}><Pencil className={`h-3.5 w-3.5 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /></Button>
                      <Button variant="ghost" size="icon" className={`h-8 w-8 ${isDay ? 'hover:bg-red-50' : 'hover:bg-red-500/10'}`} onClick={(e) => { e.stopPropagation(); deletarServico(s.id, s.nome) }}><Trash2 className="h-3.5 w-3.5 text-red-400" /></Button>
                      {isExpanded ? <ChevronUp className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} /> : <ChevronDown className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />}
                    </div>
                  </div>

                  {/* Expanded: Upsells + Reguas */}
                  {isExpanded && (
                    <div className={`px-4 pb-4 space-y-4 border-t ${isDay ? 'border-gray-100' : 'border-white/5'}`}>
                      {/* Upsells */}
                      <div className="pt-3">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className={`h-3.5 w-3.5 ${accentText}`} />
                            <span className={`text-xs font-semibold uppercase tracking-wide ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Upsells</span>
                          </div>
                          <Button size="sm" variant="outline" className={`h-7 text-[10px] ${isDay ? 'border-gray-200 text-gray-600 hover:bg-gray-50' : 'border-white/10 text-gray-400 hover:bg-white/5'}`} onClick={() => abrirNovoUpsell(s.id)}>
                            <Plus className="h-3 w-3 mr-1" /> Adicionar
                          </Button>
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
                                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => desvincularUpsell(s.id, u.id, u.nome)}>
                                  <X className={`h-3.5 w-3.5 text-red-400`} />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className={`text-xs py-3 text-center ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhum upsell cadastrado</p>
                        )}
                      </div>

                      {/* Reguas */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Sliders className={`h-3.5 w-3.5 ${accentText}`} />
                            <span className={`text-xs font-semibold uppercase tracking-wide ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Reguas de Comissao</span>
                          </div>
                          <Button size="sm" variant="outline" className={`h-7 text-[10px] ${isDay ? 'border-gray-200 text-gray-600 hover:bg-gray-50' : 'border-white/10 text-gray-400 hover:bg-white/5'}`} onClick={() => abrirNovaRegua(s.id)}>
                            <Plus className="h-3 w-3 mr-1" /> Nova Regua
                          </Button>
                        </div>
                        {s.reguas.length > 0 ? (
                          <div className="space-y-1.5">
                            {s.reguas.map((r) => (
                              <div key={r.id} className={`flex items-center justify-between p-2.5 rounded-lg ${isDay ? 'bg-gray-50' : 'bg-white/5'}`}>
                                <div className="flex items-center gap-2">
                                  <span className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>{r.nome}</span>
                                  <div className="flex gap-1.5">
                                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${isDay ? 'bg-purple-100 text-purple-700' : 'bg-purple-500/20 text-purple-400'}`}>Salao {r.percentualA}%</span>
                                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${isDay ? 'bg-blue-100 text-blue-700' : 'bg-blue-500/20 text-blue-400'}`}>Produto {r.percentualB}%</span>
                                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${isDay ? 'bg-green-100 text-green-700' : 'bg-green-500/20 text-green-400'}`}>Execucao {r.percentualC}%</span>
                                  </div>
                                </div>
                                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => deletarRegua(r.id, r.nome)}>
                                  <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className={`text-xs py-3 text-center ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Nenhuma regua cadastrada</p>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              )})}
          </div>
        )}
      </main>

      {/* ============ MODAL GENERICO ============ */}
      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent className={`sm:max-w-md max-h-[90vh] overflow-y-auto ${isDay ? 'bg-white' : 'bg-[#252830] border-white/10'}`}>
          <DialogHeader>
            <DialogTitle className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
              {editando ? 'Editar' : 'Novo'} {modalTitle}
            </DialogTitle>
            <DialogDescription className={isDay ? 'text-gray-500' : 'text-gray-400'}>
              {modalType === 'regua' ? 'Divisao 3 vias: Salao (A) + Produto (B) + Execucao (C)' :
               modalType === 'upsell' ? 'Produto adicional que aumenta o ticket' : 'Preencha os dados'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {formErrors.length > 0 && <div className="space-y-1">{formErrors.map((e, i) => (
              <div key={i} className="flex items-center gap-2 text-red-500 text-xs"><AlertCircle className="h-3.5 w-3.5 shrink-0" />{e}</div>
            ))}</div>}

            {/* PROFISSIONAL FORM */}
            {modalType === 'profissional' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Nome</label>
                  <input type="text" placeholder="Ex: Maria Silva" value={profForm.nome} onChange={e => setProfForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Tipo de Vinculo</label>
                  <select value={profForm.tipoVinculo} onChange={e => setProfForm(p => ({ ...p, tipoVinculo: e.target.value }))} className={inputClass}>
                    <option value="comissionada">Comissionada (gera financeiro)</option>
                    <option value="sublocada">Sublocada (so paga aluguel)</option>
                  </select>
                </div>
                {profForm.tipoVinculo === 'sublocada' && (
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Aluguel Mensal (R$)</label>
                    <input type="text" inputMode="decimal" placeholder="0.00" value={profForm.aluguelMensal} onChange={e => setProfForm(p => ({ ...p, aluguelMensal: e.target.value }))} className={inputClass} />
                  </div>
                )}
              </div>
            )}

            {/* SERVICO FORM */}
            {modalType === 'servico' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Nome</label>
                  <input type="text" placeholder="Ex: Corte Feminino" value={servForm.nome} onChange={e => setServForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Preco (R$)</label>
                    <input type="text" inputMode="decimal" placeholder="0.00" value={servForm.precoBase} onChange={e => setServForm(p => ({ ...p, precoBase: e.target.value }))} className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Duracao (min)</label>
                    <input type="text" inputMode="numeric" placeholder="60" value={servForm.duracaoMinutos} onChange={e => setServForm(p => ({ ...p, duracaoMinutos: e.target.value }))} className={inputClass} />
                  </div>
                </div>
              </div>
            )}

            {/* UPSELL FORM */}
            {modalType === 'upsell' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Nome do Upsell</label>
                  <input type="text" placeholder="Ex: Encapsulada" value={upsellForm.nome} onChange={e => setUpsellForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Preco (R$)</label>
                    <input type="text" inputMode="decimal" placeholder="0.00" value={upsellForm.preco} onChange={e => setUpsellForm(p => ({ ...p, preco: e.target.value }))} className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Tempo extra (min)</label>
                    <input type="text" inputMode="numeric" placeholder="15" value={upsellForm.duracaoMinutos} onChange={e => setUpsellForm(p => ({ ...p, duracaoMinutos: e.target.value }))} className={inputClass} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Modo Comissao</label>
                  <select value={upsellForm.modoComissao} onChange={e => setUpsellForm(p => ({ ...p, modoComissao: e.target.value }))} className={inputClass}>
                    <option value="herda">Herda do servico principal</option>
                    <option value="fixo">Valor fixo p/ executante</option>
                    <option value="proprio">Regua propria</option>
                  </select>
                </div>
                {upsellForm.modoComissao === 'fixo' && (
                  <div className="space-y-1.5">
                    <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Valor Fixo p/ Executante (R$)</label>
                    <input type="text" inputMode="decimal" placeholder="0.00" value={upsellForm.valorFixo} onChange={e => setUpsellForm(p => ({ ...p, valorFixo: e.target.value }))} className={inputClass} />
                    <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Valor que vai direto para quem executou</p>
                  </div>
                )}
              </div>
            )}

            {/* REGUA FORM */}
            {modalType === 'regua' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Nome da Regua</label>
                  <input type="text" placeholder="Ex: Preco Cheio, Promocao" value={regForm.nome} onChange={e => setRegForm(p => ({ ...p, nome: e.target.value }))} className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Divisao (deve somar 100%)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[['percentualA', 'A - Salao'], ['percentualB', 'B - Produto'], ['percentualC', 'C - Execucao'] as const].map(([key, label]) => (
                      <div key={key} className="space-y-1">
                        <label className={`text-[10px] font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{label}</label>
                        <input type="text" inputMode="numeric" min="0" max="100" value={regForm[key as keyof typeof regForm] as string}
                          onChange={e => setRegForm(p => ({ ...p, [key]: e.target.value }))} className={inputClass} />
                      </div>
                    ))}
                  </div>
                  <div className={`text-center text-xs font-medium py-1.5 rounded-lg ${
                    (Number(regForm.percentualA) || 0) + (Number(regForm.percentualB) || 0) + (Number(regForm.percentualC) || 0) === 100 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                  }`}>Total: {(Number(regForm.percentualA) || 0) + (Number(regForm.percentualB) || 0) + (Number(regForm.percentualC) || 0)}%</div>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className={`flex-1 ${isDay ? 'border-gray-200 text-gray-700' : 'border-white/10 text-gray-300'}`} onClick={closeModal} disabled={salvando}>Cancelar</Button>
            <Button className={`flex-1 text-white border-0 ${accentBg} hover:opacity-90 disabled:opacity-50`} onClick={salvar} disabled={salvando}>
              {salvando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Salvando...</> : editando ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Criar Acesso Profissional */}
      <Dialog open={acessoDialogAberto} onOpenChange={setAcessoDialogAberto}>
        <DialogContent className={`max-w-sm ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
          <DialogHeader>
            <DialogTitle className={`text-base ${isDay ? 'text-gray-900' : 'text-white'}`}>Criar acesso para {acessoProfNome}</DialogTitle>
            <DialogDescription className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
              Defina email e senha para que o profissional possa acessar o sistema.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            {acessoErro && <p className="text-xs text-red-500 bg-red-50 p-2 rounded-lg">{acessoErro}</p>}
            <div>
              <label className={`text-xs font-semibold mb-1 block ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Email</label>
              <input type="email" value={acessoEmail} onChange={e => setAcessoEmail(e.target.value)} placeholder="email@exemplo.com" className={inputClass} />
            </div>
            <div>
              <label className={`text-xs font-semibold mb-1 block ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>Senha</label>
              <input type="password" value={acessoSenha} onChange={e => setAcessoSenha(e.target.value)} placeholder="Minimo 6 caracteres" className={inputClass} />
            </div>
            <Button className={`w-full h-10 text-sm text-white border-0 rounded-xl ${accentBg} hover:opacity-90`} onClick={criarAcesso} disabled={acessoSalvando}>
              {acessoSalvando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Criando...</> : 'Criar Acesso'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Toast */}
      {sucessoMsg && (
        <div className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border-0 text-white text-sm font-medium animate-in fade-in slide-in-from-bottom-4`} style={{ background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)' }}>
          <Check className="h-4 w-4" />{sucessoMsg}
        </div>
      )}

      <BottomNav tema={tema} userName={userName} />
    </div>
  )
}
