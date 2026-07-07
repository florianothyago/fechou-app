'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2, Briefcase, Clock, DollarSign } from 'lucide-react'
import { ProfissionalNav } from '@/components/profissional-nav'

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

  const fetchServicos = useCallback(async () => {
    try {
      const res = await fetch('/api/profissional/servicos')
      if (res.ok) {
        const json = await res.json()
        setServicos(json.servicos || [])
        setTotalSalao(json.totalServicosSalao || 0)
      }
    } catch (err) {
      console.error('Erro:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchServicos() }, [fetchServicos])

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-5 pt-12 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Meus Servicos</h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {servicos.length} de {totalSalao} servicos do salao
        </p>
      </div>

      {/* Lista */}
      <div className="px-4 mt-4 space-y-2.5">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 text-[#F28482] animate-spin" />
          </div>
        ) : servicos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
              <Briefcase className="h-8 w-8 text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-gray-500">Nenhum servico vinculado</p>
            <p className="text-xs text-gray-400 mt-1 max-w-[220px]">
              Apos realizar seus primeiros atendimentos, seus servicos aparecerao aqui automaticamente.
            </p>
          </div>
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
                      <span className="text-xs text-gray-400">R$ {s.precoBase.toFixed(2)}</span>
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
    </div>
  )
}