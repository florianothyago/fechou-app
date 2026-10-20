'use client'
import {FinancialOverview} from '@/components/financial-overview'
import {BottomNav} from '@/components/bottom-nav'
import {useTema} from '@/hooks/useTema'
export default function DashboardPage(){const {toggleTema}=useTema();return <main className="min-h-screen bg-background text-foreground px-4 pb-28"><header className="max-w-5xl mx-auto flex justify-between items-center py-5"><h1 className="text-xl font-bold">Visão financeira</h1><button onClick={toggleTema} className="rounded-xl border px-3 py-2">Alternar tema</button></header><div className="max-w-5xl mx-auto"><FinancialOverview/></div><BottomNav/></main>}
