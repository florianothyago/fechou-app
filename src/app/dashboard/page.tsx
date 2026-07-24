'use client'

import { useEffect, useState } from 'react'
import { RefreshCw, Sun, Moon, Calendar, Users, DollarSign, Clock, TrendingUp } from 'lucide-react'
import { BottomNav } from '@/components/bottom-nav'
import { useTema } from '@/hooks/useTema'

interface KPI {
  label: string
  valor: string
  sub: string
  icon: React.ReactNode
  color: string
}

interface ResumoDia {
  agendamentosHoje: number
  confirmados: number
  cancelados: number
  faturamentoHoje: number
  faturamentoSemana: number
  clientesAtivos: number
}

export default function DashboardPage() {
  const { isDay, toggleTema } = useTema()
  const [resumo, setResumo] = useState<ResumoDia | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchResumo = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/resumo')
      if (res.ok) {
        const data = await res.json()
        setResumo(data)
      }
    } catch {
      /* silent */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    queueMicrotask(() => void fetchResumo())
  }, [])

  const kpis: KPI[] = resumo
    ? [
        {
          label: 'Agendamentos Hoje',
          valor: String(resumo.agendamentosHoje),
          sub: `${resumo.confirmados} confirmados`,
          icon: <Calendar className="h-5 w-5" />,
          color: isDay ? '#F28482' : '#5BA4C9',
        },
        {
          label: 'Faturamento Hoje',
          valor: `R$ ${resumo.faturamentoHoje.toFixed(2)}`,
          sub: 'finalizados hoje',
          icon: <DollarSign className="h-5 w-5" />,
          color: isDay ? '#907AD6' : '#264653',
        },
        {
          label: 'Faturamento Semana',
          valor: `R$ ${resumo.faturamentoSemana.toFixed(2)}`,
          sub: 'ultimos 7 dias',
          icon: <TrendingUp className="h-5 w-5" />,
          color: isDay ? '#B5838D' : '#264653',
        },
        {
          label: 'Clientes Ativos',
          valor: String(resumo.clientesAtivos),
          sub: 'com agendamento',
          icon: <Users className="h-5 w-5" />,
          color: isDay ? '#F28482' : '#5BA4C9',
        },
      ]
    : []

  const hoje = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div
      className="min-h-screen pb-28 transition-colors duration-500"
      style={{ backgroundColor: isDay ? '#FAF9F6' : '#1A1C23' }}
    >
      {/* Header */}
      <div className="sticky top-0 z-40 px-4 pt-4 pb-3" style={{
        backgroundColor: isDay ? '#FAF9F6' : '#1A1C23',
        borderBottom: `1px solid ${isDay ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'}`,
      }}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>Dashboard</h1>
            <p className={`text-sm capitalize ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>{hoje}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchResumo}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isDay ? 'hover:bg-gray-100 text-gray-600' : 'hover:bg-white/10 text-gray-400'
              }`}
            >
              <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={toggleTema}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isDay ? 'hover:bg-gray-100 text-gray-600' : 'hover:bg-white/10 text-gray-400'
              }`}
            >
              {isDay ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="px-4 mt-4">
        <div className="grid grid-cols-2 gap-3">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl p-4 animate-pulse"
                  style={{ backgroundColor: isDay ? '#FFFFFF' : '#252830' }}
                >
                  <div className="h-4 w-20 rounded mb-3" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                  <div className="h-7 w-28 rounded mb-2" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                  <div className="h-3 w-16 rounded" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                </div>
              ))
            : kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl p-4 transition-colors duration-500"
                  style={{
                    backgroundColor: isDay ? '#FFFFFF' : '#252830',
                    boxShadow: isDay
                      ? '0 1px 3px rgba(0,0,0,0.06)'
                      : '0 1px 3px rgba(0,0,0,0.2)',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
                    style={{ backgroundColor: `${kpi.color}20` }}
                  >
                    <span style={{ color: kpi.color }}>{kpi.icon}</span>
                  </div>
                  <p className={`text-xs font-medium mb-1 ${isDay ? 'text-gray-500' : 'text-gray-400'}`}>
                    {kpi.label}
                  </p>
                  <p className={`text-xl font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
                    {kpi.valor}
                  </p>
                  <p className={`text-xs mt-1 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>{kpi.sub}</p>
                </div>
              ))
          }
        </div>
      </div>

      {/* Proximos Agendamentos */}
      <div className="px-4 mt-6">
        <h2 className={`text-lg font-bold mb-3 ${isDay ? 'text-gray-900' : 'text-white'}`}>
          Proximos Agendamentos
        </h2>
        <div className="space-y-2">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl p-4 animate-pulse"
                style={{ backgroundColor: isDay ? '#FFFFFF' : '#252830' }}
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                  <div className="flex-1">
                    <div className="h-4 w-32 rounded mb-2" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                    <div className="h-3 w-24 rounded" style={{ backgroundColor: isDay ? '#E5E7EB' : '#3A3D45' }} />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className={`rounded-2xl p-6 text-center ${isDay ? 'text-gray-400' : 'text-gray-500'}`} style={{ backgroundColor: isDay ? '#FFFFFF' : '#252830' }}>
              <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Nenhum agendamento proximo</p>
            </div>
          )}
        </div>
      </div>

      <BottomNav tema={isDay ? 'day' : 'night'} />
    </div>
  )
}
