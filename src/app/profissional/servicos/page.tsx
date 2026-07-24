'use client'

import { useEffect, useState, useCallback } from 'react'
import { Clock, DollarSign } from 'lucide-react'
import { ProfissionalNav } from '@/components/profissional-nav'
import { formatarMoeda, PortalState } from '@/components/profissional/portal-ui'

interface ServicoVinculado {
  id: string
  nome: string
  precoBase: number
  duracaoMinutos: number
  totalExecucoes: number
}

export default function ProfissionalServicosPage() {
  const [servicos, setServicos] = useState<ServicoVinculado[]>([])
  const [totalSalao, setTotalSalao] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchServicos = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/profissional/servicos')
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar servicos')
      setServicos(json.servicos || [])
      setTotalSalao(json.totalServicosSalao || 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar servicos')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carregamento inicial da lista
    fetchServicos()
  }, [fetchServicos])

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {/* Header */}
      <div className="border-b border-gray-100 bg-white px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto max-w-5xl">
        <h1 className="text-xl font-bold text-gray-900">Meus Servicos</h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {servicos.length} de {totalSalao} servicos do salao
        </p>
        </div>
      </div>

      {/* Lista */}
      <div className="mx-auto mt-4 grid max-w-5xl gap-3 px-3 sm:px-6 md:grid-cols-2">
        {loading ? (
          <div className="md:col-span-2"><PortalState kind="loading" title="Carregando servicos" /></div>
        ) : error ? (
          <div className="md:col-span-2"><PortalState kind="error" description={error} onRetry={fetchServicos} /></div>
        ) : servicos.length === 0 ? (
          <div className="md:col-span-2"><PortalState kind="empty" title="Nenhum servico realizado" description="Seus servicos aparecerao aqui apos o primeiro atendimento finalizado." /></div>
        ) : (
          servicos.map(s => (
            <div
              key={s.id}
              className="bg-white rounded-2xl p-4 border border-gray-100"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{s.nome}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-gray-400" />
                      <span className="text-xs text-gray-400">{s.duracaoMinutos} min</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-3 w-3 text-gray-400" />
                      <span className="text-xs text-gray-400">{formatarMoeda(s.precoBase)}</span>
                    </div>
                  </div>
                </div>
                <div className="bg-[#F28482]/10 rounded-xl px-3 py-1.5 text-center shrink-0 ml-3">
                  <p className="text-lg font-bold text-[#F28482]">{s.totalExecucoes}</p>
                  <p className="text-[10px] text-gray-400">execucoes</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <ProfissionalNav />
    </main>
  )
}
