'use client'

import { useState } from 'react'
import { Coins, Sun, Moon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BottomNav } from '@/components/bottom-nav'
import { ConfigDrawer } from '@/components/config-drawer'
import { useTema } from '@/hooks/useTema'
import { useSession } from '@/hooks/useSession'
import { FinanceWorkspace } from '@/features/finance/components/finance-workspace'

export default function FinanceiroPage() {
  const session = useSession()
  const { tema, toggleTema, isDay } = useTema()
  const [configOpen, setConfigOpen] = useState(false)
  if (session.loading) return <main className="p-6" role="status">Verificando sua conta…</main>
  if (!session.scope) return <main className="p-6 space-y-3">
    <p role="alert">{session.error?.message ?? 'Não foi possível confirmar sua conta para acessar o financeiro.'}</p>
    <button type="button" className="underline" onClick={() => void session.reload()}>Tentar novamente</button>
    <a className="block underline" href="/login">Entrar na conta</a>
  </main>
  return <div className={`min-h-screen transition-colors duration-500 ${isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'}`}>
    <header className="sticky top-0 z-50 backdrop-blur-md border-b" style={{ borderColor: isDay ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)', backgroundColor: isDay ? 'rgba(250,249,246,0.85)' : 'rgba(26,28,35,0.85)' }}>
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3"><div className="w-9 h-9 rounded-xl flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg, #907AD6, #B5838D)' }}><Coins className="h-4 w-4" /></div><div><h1 className={`text-lg font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>Financeiro</h1><p className="text-xs text-gray-500">Comissões e histórico</p></div></div>
        <Button variant="ghost" size="icon" onClick={toggleTema} aria-label="Alternar tema">{isDay ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}</Button>
      </div>
    </header>
    <main className="pb-24"><FinanceWorkspace key={`${session.scope.salonId}:${session.scope.userId}`} scope={session.scope} userName={session.userName} tema={tema} toggleTema={toggleTema} isDay={isDay} onOpenConfig={() => setConfigOpen(true)} /></main>
    <BottomNav tema={tema} onOpenConfig={() => setConfigOpen(true)} userName={session.userName} />
    <ConfigDrawer open={configOpen} onOpenChange={setConfigOpen} tema={tema} />
  </div>
}
