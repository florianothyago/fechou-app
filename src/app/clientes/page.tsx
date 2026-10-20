'use client'

import {CrmWorkspace} from '@/components/crm-workspace'
import { useEffect, useState, useCallback } from 'react'
import { Users, Moon, Sun, Plus, Search, Loader2, Check, Phone, Cake, Calendar, X } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'

// --- Types ---
interface Cliente {
  id: string
  nome: string
  telefone: string
}

export default function ClientesPage() {
  const { tema, toggleTema, isDay } = useTema()
  const { userName } = useSession()
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sucessoMsg, setSucessoMsg] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [formNome, setFormNome] = useState('')
  const [formTelefone, setFormTelefone] = useState('')
  const [configOpen, setConfigOpen] = useState(false)

  const cardBg = isDay ? 'bg-white' : 'bg-[#252830]'
  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]' : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'}`
  const accentBg = isDay ? 'bg-[#F28482]' : 'bg-[#264653]'

  const fetchClientes = useCallback(async () => {
    try {
      const res = await fetch('/api/clientes')
      const data = await res.json()
      setClientes(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => void fetchClientes())
  }, [fetchClientes])

  const mostrarSucesso = (msg: string) => {
    setSucessoMsg(msg)
    setTimeout(() => setSucessoMsg(null), 3000)
  }

  const handleCreate = async () => {
    if (!formNome.trim()) return
    setSalvando(true)
    try {
      const res = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: formNome.trim(), telefone: formTelefone.trim() }),
      })
      if (res.ok) {
        setShowForm(false)
        setFormNome('')
        setFormTelefone('')
        mostrarSucesso('Cliente cadastrado com sucesso')
        await fetchClientes()
      }
    } catch {
      // silent
    } finally {
      setSalvando(false)
    }
  }

  const filtered = search.trim()
    ? clientes.filter(c => c.nome.toLowerCase().includes(search.toLowerCase()))
    : clientes

  return (
    <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
      {/* Header */}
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
                background: isDay
                  ? 'linear-gradient(135deg, #907AD6, #B5838D)'
                  : 'linear-gradient(135deg, #264653, #907AD6)',
              }}
            >
              <Users className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>
                Clientes
              </h1>
              <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                Mini-CRM &middot; {clientes.length} cadastrados
              </p>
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
      <div className="max-w-5xl mx-auto px-4"><CrmWorkspace/></div>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-4 py-5 space-y-4 pb-24">
        {/* Smart Panel */}
        <div className="grid grid-cols-2 gap-3">
          <Card className={`border-0 shadow-sm ${cardBg}`}>
            <CardContent className="p-4 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: isDay
                    ? 'linear-gradient(135deg, #907AD6, #B5838D)'
                    : 'linear-gradient(135deg, #264653, #907AD6)',
                }}
              >
                <Cake className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>3</p>
                <p className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Aniversariantes do Mês</p>
              </div>
            </CardContent>
          </Card>
          <Card className={`border-0 shadow-sm ${cardBg}`}>
            <CardContent className="p-4 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: isDay
                    ? 'linear-gradient(135deg, #907AD6, #B5838D)'
                    : 'linear-gradient(135deg, #264653, #907AD6)',
                }}
              >
                <Calendar className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className={`text-lg font-bold leading-tight ${isDay ? 'text-gray-900' : 'text-white'}`}>12</p>
                <p className={`text-[11px] ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>Agendamentos da Semana</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search + New Button */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
            <input
              type="text"
              placeholder="Buscar por nome..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <Button
            onClick={() => setShowForm(true)}
            className={`h-10 px-4 text-sm font-medium text-white border-0 rounded-xl ${accentBg} hover:opacity-90 shrink-0`}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            <span className="hidden sm:inline">Novo</span>
          </Button>
        </div>

        {/* Inline Form */}
        {showForm && (
          <Card className={`border-0 shadow-sm ${cardBg} overflow-hidden`}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Plus className={`h-4 w-4 ${isDay ? 'text-[#907AD6]' : 'text-[#907AD6]'}`} />
                  <span className={`text-sm font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    Novo Cliente
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
                  onClick={() => { setShowForm(false); setFormNome(''); setFormTelefone('') }}
                >
                  <X className={`h-4 w-4 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                </Button>
              </div>
              <input
                type="text"
                placeholder="Nome completo *"
                value={formNome}
                onChange={e => setFormNome(e.target.value)}
                className={inputClass}
                autoFocus
              />
              <input
                type="tel"
                placeholder="WhatsApp (opcional)"
                value={formTelefone}
                onChange={e => setFormTelefone(e.target.value)}
                className={inputClass}
              />
              <Button
                onClick={handleCreate}
                disabled={!formNome.trim() || salvando}
                className={`w-full h-10 text-sm font-medium text-white border-0 rounded-xl ${accentBg} hover:opacity-90 disabled:opacity-50`}
              >
                {salvando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Salvando...
                  </>
                ) : (
                  'Cadastrar Cliente'
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Client List */}
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : filtered.length > 0 ? (
          <div className="space-y-2">
            {filtered.map((c, i) => (
              <Card key={c.id} className={`border-0 shadow-sm ${cardBg} overflow-hidden`}>
                <CardContent className="p-3 flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
                    style={{
                      background: isDay
                        ? `linear-gradient(135deg, ${['#907AD6', '#B5838D', '#E8998D', '#84A59D', '#F2CC8F'][i % 5]}, ${['#B5838D', '#907AD6', '#F28482', '#907AD6', '#F28482'][i % 5]})`
                        : 'linear-gradient(135deg, #264653, #907AD6)',
                    }}
                  >
                    {c.nome.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold truncate ${isDay ? 'text-gray-900' : 'text-white'}`}>
                      {c.nome}
                    </p>
                    {c.telefone ? (
                      <div className="flex items-center gap-1 mt-0.5">
                        <Phone className={`h-3 w-3 ${isDay ? 'text-gray-400' : 'text-gray-500'}`} />
                        <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                          {c.telefone}
                        </p>
                      </div>
                    ) : (
                      <p className={`text-xs mt-0.5 ${isDay ? 'text-gray-300' : 'text-gray-600'}`}>
                        Sem telefone
                      </p>
                    )}
                  </div>
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: isDay ? '#907AD6' : '#907AD6', opacity: 0.5 }}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : search.trim() ? (
          <div className="text-center py-12">
            <Search className={`h-10 w-10 mx-auto mb-3 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
            <p className={`text-sm font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
              Nenhum cliente encontrado para &quot;{search}&quot;
            </p>
          </div>
        ) : (
          <div className="text-center py-12">
            <Users className={`h-10 w-10 mx-auto mb-3 ${isDay ? 'text-gray-300' : 'text-gray-600'}`} />
            <p className={`text-sm font-medium ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
              Nenhum cliente cadastrado
            </p>
            <p className={`text-xs mt-1 ${isDay ? 'text-gray-300' : 'text-gray-600'}`}>
              Toque em &quot;Novo&quot; para adicionar
            </p>
          </div>
        )}
      </main>

      {/* Toast */}
      {sucessoMsg && (
        <div
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border-0 text-white text-sm font-medium animate-in fade-in slide-in-from-bottom-4`}
          style={{
            background: isDay
              ? 'linear-gradient(135deg, #907AD6, #B5838D)'
              : 'linear-gradient(135deg, #264653, #907AD6)',
          }}
        >
          <Check className="h-4 w-4" />
          {sucessoMsg}
        </div>
      )}

      <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={userName} />
      <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />
    </div>
  )
}
