'use client'

import { useEffect, useState } from 'react'
import { Copy, Check, Store, Clock, Link2, Loader2, X, Sun, Moon } from 'lucide-react'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'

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

export default function ConfiguracoesPage() {
  const { tema, toggleTema, isDay } = useTema()
  const { userName } = useSession()
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)

  const [nome, setNome] = useState('')
  const [slug, setSlug] = useState('')
  const [abertura, setAbertura] = useState('08:00')
  const [fechamento, setFechamento] = useState('20:00')

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/configuracoes')
      const data = await res.json()
      if (data.erro) return
      setNome(data.nome)
      setSlug(data.slug)
      setAbertura(minutosParaHora(data.horaAbertura))
      setFechamento(minutosParaHora(data.horaFechamento))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchConfig() }, [])

  const linkPublico = typeof window !== 'undefined'
    ? `${window.location.origin}/${slug}/agendar`
    : ''

  const copiarLink = async () => {
    await navigator.clipboard.writeText(linkPublico)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const salvar = async () => {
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
    } catch {
      alert('Erro ao salvar')
    } finally {
      setSalvando(false)
    }
  }

  const slugValido = isValidSlug(slug)
  const horarioValido = horaParaMinutos(fechamento) > horaParaMinutos(abertura)

  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const inputClass = `w-full px-4 py-3 rounded-xl border text-sm outline-none transition-colors ${
    isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]' : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'
  }`

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      <header
        className="sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-500"
        style={{
          borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)',
          backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm"
              style={{
                background: isDay ? 'linear-gradient(135deg, #907AD6, #B5838D)' : 'linear-gradient(135deg, #264653, #907AD6)',
              }}
            >
              <Store className="h-4 w-4" />
            </div>
            <div>
              <h1 className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>Configuracoes</h1>
              <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Dados do salao e link publico</p>
            </div>
          </div>
          <button
            variant="ghost"
            onClick={toggleTema}
            className={`p-2 rounded-full transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
          >
            {isDay ? (
              <Moon className="h-4 w-4 text-gray-500" />
            ) : (
              <Sun className="h-4 w-4 text-[#5BA4C9]" />
            )}
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-6 pb-24">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[#907AD6]" /></div>
        ) : (
          <>
            {/* Dados do Salão */}
            <div className={`rounded-2xl shadow-sm border-0 p-5 space-y-4 transition-colors duration-500 ${cardBg}`}>
              <div className="flex items-center gap-2">
                <Store className={`h-4 w-4 ${isDay ? 'text-[#907AD6]' : 'text-[#5BA4C9]'}`} />
                <h2 className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>Dados do Salao</h2>
              </div>
              <div className="space-y-1.5">
                <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Nome</label>
                <input type="text" value={nome} onChange={e => setNome(e.target.value)} className={inputClass} />
              </div>
              <div className="space-y-1.5">
                <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Slug (URL publica)</label>
                <input
                  type="text" value={slug}
                  onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className={`${inputClass} ${slugValido ? '' : 'border-red-300 focus:border-red-400'}`}
                  placeholder="ex: studio-da-ana"
                />
                {!slugValido && slug.length > 0 && (
                  <p className="text-xs text-red-500">Use apenas letras minusculas, numeros e hifens</p>
                )}
              </div>
            </div>

            {/* Link Público */}
            <div className={`rounded-2xl shadow-sm border-0 p-5 space-y-3 transition-colors duration-500 ${cardBg}`}>
              <div className="flex items-center gap-2">
                <Link2 className={`h-4 w-4 ${isDay ? 'text-[#907AD6]' : 'text-[#5BA4C9]'}`} />
                <h2 className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>Link de Agendamento</h2>
              </div>
              <div className="flex items-center gap-2">
                <div className={`flex-1 px-4 py-3 rounded-xl text-sm font-medium truncate border ${
                  isDay ? 'bg-[#907AD6]/5 border-[#907AD6]/20 text-[#907AD6]'
                       : 'bg-[#907AD6]/10 border-[#907AD6]/30 text-[#907AD6]'
                }`}>
                  {linkPublico}
                </div>
                <button onClick={copiarLink} className={`shrink-0 p-3 rounded-xl text-white transition-colors ${
                  isDay ? 'bg-[#907AD6] hover:bg-[#7D6AC2]' : 'bg-[#264653] hover:bg-[#2d5263]'
                }`}>
                  {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Compartilhe com seus clientes para agendamento online</p>
            </div>

            {/* Horário */}
            <div className={`rounded-2xl shadow-sm border-0 p-5 space-y-4 transition-colors duration-500 ${cardBg}`}>
              <div className="flex items-center gap-2">
                <Clock className={`h-4 w-4 ${isDay ? 'text-[#907AD6]' : 'text-[#5BA4C9]'}`} />
                <h2 className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>Horario de Funcionamento</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Abertura</label>
                  <input type="time" value={abertura} onChange={e => setAbertura(e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className={`text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`}>Fechamento</label>
                  <input type="time" value={fechamento} onChange={e => setFechamento(e.target.value)} className={inputClass} />
                </div>
              </div>
              {!horarioValido && <p className="text-xs text-red-500">Fechamento deve ser depois da abertura</p>}
              <div className={`p-3 rounded-xl text-xs ${
                isDay ? 'bg-gray-50 text-gray-500' : 'bg-white/[0.03] text-gray-500'
              }`}>
                Horarios disponiveis: {abertura} as {fechamento} (intervalo 30min)
              </div>
            </div>

            <button
              onClick={salvar}
              disabled={!nome.trim() || !slugValido || !horarioValido || salvando}
              className={`w-full py-3.5 text-white rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 ${
                isDay ? 'bg-[#907AD6] hover:bg-[#7D6AC2]' : 'bg-[#264653] hover:bg-[#2d5263]'
              }`}
            >
              {salvando ? <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</> : sucesso ? <><Check className="h-4 w-4" /> Salvo!</> : 'Salvar Configuracoes'}
            </button>
          </>
        )}
      </main>

      <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={userName} />
      <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />
    </div>
  )
}