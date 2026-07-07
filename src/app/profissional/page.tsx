'use client'

import { useEffect, useState, useCallback } from 'react'
import { Calendar, Clock, DollarSign, ChevronRight, Loader2, CalendarX, User, Briefcase } from 'lucide-react'
import Link from 'next/link'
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

interface ProfissionalData {
  profissional: { id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number; ativo: boolean }
  salao: { nome: string; slug: string; horaAbertura: number; horaFechamento: number }
  resumo: { agendamentosHoje: number; totalAtendidos: number; saldoAPagar: number; servicosVinculados: { id: string; nome: string; precoBase: number; duracaoMinutos: number }[] }
}

export default function ProfissionalPage() {
  const [data, setData] = useState<ProfissionalData | null>(null)
  const [agendamentos, setAgendamentos] = useState<AgendamentoItem[]>([])
  const [loading, setLoading] = useState(true)
  const [dataSelecionada, setDataSelecionada] = useState(() => {
    const h = new Date()
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`
  })

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch('/api/profissional/me')
      if (res.ok) setData(await res.json())
    } catch (err) {
      console.error('Erro ao buscar dados do profissional:', err)
    }
  }, [])

  const fetchAgenda = useCallback(async (dataStr: string) => {
    try {
      const res = await fetch(`/api/profissional/agenda?data=${dataStr}`)
      if (res.ok) {
        const json = await res.json()
        setAgendamentos(json.agendamentos || [])
      }
    } catch (err) {
      console.error('Erro ao buscar agenda:', err)
    }
  }, [])

  useEffect(() => {
    Promise.all([fetchMe(), fetchAgenda(dataSelecionada)]).finally(() => setLoading(false))
  }, [fetchMe, fetchAgenda, dataSelecionada])

  const formatDate = (d: string) => {
    const [y, m, day] = d.split('-')
    return new Date(Number(y), Number(m) - 1, Number(day)).toLocaleDateString('pt-BR', {
      weekday: 'long', day: 'numeric', month: 'short'
    })
  }

  const statusBadge = (status: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      agendado: { bg: 'bg-blue-50', text: 'text-blue-600', label: 'Agendado' },
      confirmado: { bg: 'bg-green-50', text: 'text-green-600', label: 'Confirmado' },
      em_andamento: { bg: 'bg-yellow-50', text: 'text-yellow-600', label: 'Em andamento' },
      finalizado: { bg: 'bg-gray-50', text: 'text-gray-500', label: 'Finalizado' },
      cancelado: { bg: 'bg-red-50', text: 'text-red-500', label: 'Cancelado' },
      no_show: { bg: 'bg-orange-50', text: 'text-orange-500', label: 'No-show' },
    }
    const s = map[status] || { bg: 'bg-gray-50', text: 'text-gray-500', label: status }
    return <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.bg} ${s.text}`}>{s.label}</span>
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-[#F28482] animate-spin" />
      </div>
    )
  }

  const nomeProfissional = data?.profissional.nome || 'Profissional'

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-5 pt-12 pb-4">
        <p className="text-xs text-gray-400 font-medium">{data?.salao.nome || 'Salao'}</p>
        <h1 className="text-xl font-bold text-gray-900 mt-0.5">
          Ola, <span className="text-[#F28482]">{nomeProfissional}</span>
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {data?.profissional.tipoVinculo === 'sublocada' ? 'Profissional sublocada' : 'Profissional comissionada'}
        </p>
      </div>

      {/* Stats */}
      <div className="px-4 mt-4 grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100">
          <Calendar className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{data?.resumo.agendamentosHoje || 0}</p>
          <p className="text-[10px] text-gray-400">Hoje</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100">
          <Clock className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{data?.resumo.totalAtendidos || 0}</p>
          <p className="text-[10px] text-gray-400">Atendidos</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100">
          <DollarSign className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">
            R$ {(data?.resumo.saldoAPagar || 0).toFixed(0)}
          </p>
          <p className="text-[10px] text-gray-400">A receber</p>
        </div>
      </div>

      {/* Seletor de data */}
      <div className="px-4 mt-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">Agenda</h2>
          <input
            type="date"
            value={dataSelecionada}
            onChange={e => setDataSelecionada(e.target.value)}
            className="text-xs text-gray-500 bg-white border border-gray-200 rounded-lg px-2 py-1.5"
          />
        </div>
        <p className="text-xs text-gray-400 mb-3 capitalize">{formatDate(dataSelecionada)}</p>
      </div>

      {/* Lista de agendamentos */}
      <div className="px-4 space-y-2.5">
        {agendamentos.length === 0 ? (
          /* Estado vazio */
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
              <CalendarX className="h-8 w-8 text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-gray-500">Nenhum agendamento</p>
            <p className="text-xs text-gray-400 mt-1 max-w-[200px]">
              Voce nao tem agendamentos neste dia
            </p>
          </div>
        ) : (
          agendamentos.map(item => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 border border-gray-100 flex items-center gap-3"
            >
              <div className="bg-[#F28482]/10 rounded-xl px-3 py-2 text-center shrink-0">
                <p className="text-sm font-bold text-[#F28482]">{item.horario}</p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{item.cliente}</p>
                <p className="text-xs text-gray-400 truncate">{item.servico}</p>
                {item.adicionais.length > 0 && (
                  <p className="text-[10px] text-gray-300 truncate">
                    +{item.adicionais.map(a => a.nome).join(', ')}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {statusBadge(item.status)}
                <p className="text-xs font-semibold text-gray-600">
                  R$ {item.preco.toFixed(2)}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Links rapidos */}
      {data && (
        <div className="px-4 mt-6 space-y-2">
          <Link
            href="/profissional/servicos"
            className="flex items-center justify-between bg-white rounded-2xl p-4 border border-gray-100 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
                <Briefcase className="h-4 w-4 text-[#F28482]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Meus servicos</p>
                <p className="text-xs text-gray-400">{data.resumo.servicosVinculados.length} servico(s)</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" />
          </Link>
          <Link
            href="/profissional/perfil"
            className="flex items-center justify-between bg-white rounded-2xl p-4 border border-gray-100 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
                <User className="h-4 w-4 text-[#F28482]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Meu perfil</p>
                <p className="text-xs text-gray-400">{nomeProfissional}</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" />
          </Link>
        </div>
      )}

      <ProfissionalNav userName={nomeProfissional} />
    </div>
  )
}