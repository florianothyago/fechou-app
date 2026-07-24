'use client'

import { useEffect, useState, useCallback } from 'react'
import { Calendar, Clock, DollarSign, ChevronRight, User, Briefcase } from 'lucide-react'
import Link from 'next/link'
import { ProfissionalNav } from '@/components/profissional-nav'
import { PortalState, StatusBadge, formatarMoeda } from '@/components/profissional/portal-ui'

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
  const [error, setError] = useState('')
  const [dataSelecionada, setDataSelecionada] = useState(() => {
    const h = new Date()
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`
  })

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch('/api/profissional/me')
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar os dados')
      setData(json)
    } catch (err) { throw err }
  }, [])

  const fetchAgenda = useCallback(async (dataStr: string) => {
    try {
      const res = await fetch(`/api/profissional/agenda?data=${dataStr}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar a agenda')
      setAgendamentos(json.agendamentos || [])
    } catch (err) { throw err }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a data selecionada inicia uma nova consulta
    setLoading(true)
    setError('')
    Promise.all([fetchMe(), fetchAgenda(dataSelecionada)])
      .catch(err => setError(err instanceof Error ? err.message : 'Nao foi possivel carregar o portal'))
      .finally(() => setLoading(false))
  }, [fetchMe, fetchAgenda, dataSelecionada])

  const formatDate = (d: string) => {
    const [y, m, day] = d.split('-')
    return new Date(Number(y), Number(m) - 1, Number(day)).toLocaleDateString('pt-BR', {
      weekday: 'long', day: 'numeric', month: 'short'
    })
  }

  if (loading) {
    return <main className="min-h-screen bg-[#FAF9F6]"><PortalState kind="loading" title="Carregando portal" /></main>
  }
  if (error || !data) {
    return <main className="min-h-screen bg-[#FAF9F6]"><PortalState kind="error" description={error} onRetry={() => window.location.reload()} /></main>
  }

  const nomeProfissional = data?.profissional.nome || 'Profissional'

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {/* Header */}
      <div className="border-b border-gray-100 bg-white px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto max-w-5xl">
        <p className="text-xs text-gray-400 font-medium">{data?.salao.nome || 'Salao'}</p>
        <h1 className="text-xl font-bold text-gray-900 mt-0.5">
          Ola, <span className="text-[#F28482]">{nomeProfissional}</span>
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {data?.profissional.tipoVinculo === 'sublocada' ? 'Profissional sublocada' : 'Profissional comissionada'}
        </p>
        </div>
      </div>

      {/* Stats */}
      <div className="mx-auto mt-4 grid max-w-5xl grid-cols-3 gap-2 px-3 sm:gap-3 sm:px-6">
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
      <div className="mx-auto mt-5 max-w-5xl px-3 sm:px-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">Agenda</h2>
          <input
            type="date"
            value={dataSelecionada}
            onChange={e => setDataSelecionada(e.target.value)}
            aria-label="Data da agenda"
            className="min-h-11 max-w-[10.5rem] rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-600"
          />
        </div>
        <p className="text-xs text-gray-400 mb-3 capitalize">{formatDate(dataSelecionada)}</p>
      </div>

      {/* Lista de agendamentos */}
      <div className="mx-auto grid max-w-5xl gap-3 px-3 sm:px-6 md:grid-cols-2">
        {agendamentos.length === 0 ? (
          <div className="md:col-span-2"><PortalState kind="empty" title="Nenhum agendamento" description="Voce nao tem agendamentos neste dia." /></div>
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
                <StatusBadge status={item.status} />
                <p className="text-xs font-semibold text-gray-600">
                  {formatarMoeda(item.preco)}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Links rapidos */}
      {data && (
        <div className="mx-auto mt-6 max-w-5xl space-y-2 px-3 sm:px-6">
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

      <ProfissionalNav />
    </main>
  )
}
