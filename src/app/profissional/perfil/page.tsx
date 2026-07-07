'use client'

import { useEffect, useState } from 'react'
import { Loader2, User, Building2, Link as LinkIcon, CreditCard } from 'lucide-react'
import { ProfissionalNav } from '@/components/profissional-nav'

interface PerfilData {
  profissional: {
    id: string
    nome: string
    tipoVinculo: string
    geraFinanceiro: boolean
    aluguelMensal: number
    ativo: boolean
  }
  salao: { nome: string; slug: string; horaAbertura: number; horaFechamento: number }
  resumo: {
    agendamentosHoje: number
    totalAtendidos: number
    saldoAPagar: number
    servicosVinculados: { id: string; nome: string; precoBase: number; duracaoMinutos: number }[]
  }
}

export default function ProfissionalPerfilPage() {
  const [data, setData] = useState<PerfilData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/profissional/me')
      .then(r => r.ok ? r.json() : null)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const formatHora = (minutos: number) => {
    const h = Math.floor(minutos / 60)
    const m = minutos % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-[#F28482] animate-spin" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <p className="text-sm text-gray-500">Erro ao carregar perfil</p>
      </div>
    )
  }

  const { profissional, salao, resumo } = data

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-5 pt-12 pb-4">
        <h1 className="text-xl font-bold text-gray-900">Meu Perfil</h1>
        <p className="text-xs text-gray-400 mt-0.5">Dados da sua conta</p>
      </div>

      {/* Avatar + Nome */}
      <div className="px-4 mt-6 flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#F28482] to-[#B5838D] flex items-center justify-center mb-3">
          <span className="text-2xl font-bold text-white">
            {profissional.nome.charAt(0).toUpperCase()}
          </span>
        </div>
        <h2 className="text-lg font-bold text-gray-900">{profissional.nome}</h2>
        <p className="text-xs text-gray-400 mt-0.5">
          {profissional.tipoVinculo === 'sublocada' ? 'Sublocada' : 'Comissionada'}
        </p>
      </div>

      {/* Cards de informacao */}
      <div className="px-4 mt-6 space-y-3">
        {/* Salao */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
              <Building2 className="h-4 w-4 text-[#F28482]" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Salao</p>
              <p className="text-sm font-semibold text-gray-900">{salao.nome}</p>
            </div>
          </div>
        </div>

        {/* Horario de funcionamento */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
              <CreditCard className="h-4 w-4 text-[#F28482]" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Horario de funcionamento</p>
              <p className="text-sm font-semibold text-gray-900">
                {formatHora(salao.horaAbertura)} - {formatHora(salao.horaFechamento)}
              </p>
            </div>
          </div>
        </div>

        {/* Link do salao */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
              <LinkIcon className="h-4 w-4 text-[#F28482]" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Link de agendamento</p>
              <p className="text-sm font-semibold text-gray-900">fechou.app/{salao.slug}</p>
            </div>
          </div>
        </div>

        {/* Tipo de vinculo */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
              <User className="h-4 w-4 text-[#F28482]" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-400">Tipo de vinculo</p>
              <p className="text-sm font-semibold text-gray-900">
                {profissional.tipoVinculo === 'sublocada' ? 'Sublocada' : 'Comissionada'}
              </p>
            </div>
            {profissional.tipoVinculo === 'sublocada' && (
              <div className="text-right">
                <p className="text-xs text-gray-400">Aluguel mensal</p>
                <p className="text-sm font-bold text-gray-900">R$ {profissional.aluguelMensal.toFixed(2)}</p>
              </div>
            )}
          </div>
        </div>

        {/* Estatisticas */}
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <p className="text-xs font-semibold text-gray-400 mb-3">Suas estatisticas</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-lg font-bold text-gray-900">{resumo.totalAtendidos}</p>
              <p className="text-[10px] text-gray-400">Atendimentos</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-gray-900">{resumo.servicosVinculados.length}</p>
              <p className="text-[10px] text-gray-400">Servicos</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-gray-900">
                R$ {resumo.saldoAPagar.toFixed(0)}
              </p>
              <p className="text-[10px] text-gray-400">A receber</p>
            </div>
          </div>
        </div>
      </div>

      <ProfissionalNav />
    </div>
  )
}