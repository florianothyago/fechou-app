'use client'

import { useEffect, useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Briefcase } from 'lucide-react'
import { ProfissionalNav } from '@/components/profissional-nav'

interface AgendamentoItem {
  id: string
  horario: string
  data: string
  cliente: string
  clienteTelefone: string
  servico: string
  servicoId: string
  preco: number
  status: string
  adicionais: { id: string; nome: string; preco: number }[]
}

export default function ProfissionalAgendamentosPage() {
  const [agendamentos, setAgendamentos] = useState<AgendamentoItem[]>([])
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

  const fetchAgenda = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/profissional/agenda?data=${dataInicio}`)
      if (res.ok) {
        const json = await res.json()
        setAgendamentos(json.agendamentos || [])
      }
    } catch (err) {
      console.error('Erro:', err)
    } finally {
      setLoading(false)
    }
  }, [dataInicio])

  useEffect(() => { fetchAgenda() }, [fetchAgenda])

  const statusBadge = (status: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      agendado: { bg: 'bg-blue-50', text: 'text-blue-600', label: 'Agendado' },
      confirmado: { bg: 'bg-green-50', text: 'text-green-600', label: 'Confirmado' },
      em_andamento: { bg: 'bg-yellow-50', text: 'text-yellow-600', label: 'Em andamento' },
      finalizado: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Finalizado' },
      cancelado: { bg: 'bg-red-50', text: 'text-red-500', label: 'Cancelado' },
      no_show: { bg: 'bg-orange-50', text: 'text-orange-500', label: 'No-show' },
    }
    const s = map[status] || { bg: 'bg-gray-50', text: 'text-gray-500', label: status }
    return <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.bg} ${s.text}`}>{s.label}</span>
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-5 pt-12 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Meus Agendamentos</h1>
        <p className="text-xs text-gray-400 mt-0.5">Historico completo de atendimentos</p>
      </div>

      {/* Data picker */}
      <div className="px-4 mt-4 flex items-center gap-3">
        <button
          onClick={() => {
            const d = new Date(dataInicio)
            d.setDate(d.getDate() - 7)
            setDataInicio(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
          }}
          className="p-2 rounded-xl bg-white border border-gray-200"
        >
          <ChevronLeft className="h-4 w-4 text-gray-500" />
        </button>
        <input
          type="date"
          value={dataInicio}
          onChange={e => setDataInicio(e.target.value)}
          className="flex-1 text-sm text-gray-700 bg-white border border-gray-200 rounded-xl px-3 py-2 text-center"
        />
        <button
          onClick={() => {
            const d = new Date(dataInicio)
            d.setDate(d.getDate() + 7)
            setDataInicio(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
          }}
          className="p-2 rounded-xl bg-white border border-gray-200"
        >
          <ChevronRight className="h-4 w-4 text-gray-500" />
        </button>
      </div>

      {/* Lista */}
      <div className="px-4 mt-4 space-y-2.5">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 text-[#F28482] animate-spin" />
          </div>
        ) : agendamentos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
              <Briefcase className="h-8 w-8 text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-gray-500">Nenhum agendamento</p>
            <p className="text-xs text-gray-400 mt-1 max-w-[220px]">
              Nao ha agendamentos para esta data. Seus atendimentos aparecerao aqui automaticamente.
            </p>
          </div>
        ) : (
          agendamentos.map(item => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 border border-gray-100"
            >
              <div className="flex items-start gap-3">
                <div className="bg-[#F28482]/10 rounded-xl px-3 py-2 text-center shrink-0">
                  <p className="text-sm font-bold text-[#F28482]">{item.horario}</p>
                  <p className="text-[10px] text-gray-400">{item.data}</p>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900 truncate">{item.cliente}</p>
                    {statusBadge(item.status)}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{item.servico}</p>
                  {item.adicionais.length > 0 && (
                    <p className="text-[10px] text-gray-300 mt-0.5">
                      +{item.adicionais.map(a => a.nome).join(', ')}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-gray-600 mt-1">
                    R$ {item.preco.toFixed(2)}
                  </p>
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