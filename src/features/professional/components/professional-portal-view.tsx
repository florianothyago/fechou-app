'use client'

import { Calendar, CheckCircle2, Clock, DollarSign, XCircle } from 'lucide-react'
import { PortalState, StatusBadge, formatarMoeda } from '@/components/profissional/portal-ui'
import type { ReadState } from '@/features/shared/feedback/read-state'
import {
  buildPersonalBookingPath,
  classifyProfessionalPortalFailure,
  type ProfessionalAgendaItem,
  type ProfessionalAgendaResponse,
  type ProfessionalPortalMe,
} from '../clients/professional-client'

export interface ProfessionalAgendaListProps {
  agendaState: ReadState<ProfessionalAgendaResponse>
  onRetry: () => void
  onCloseAppointment?: (item: ProfessionalAgendaItem) => void
  onCancelAppointment?: (item: ProfessionalAgendaItem) => void
}

export function ProfessionalAgendaList({
  agendaState,
  onRetry,
  onCloseAppointment,
  onCancelAppointment,
}: ProfessionalAgendaListProps) {
  const value = 'value' in agendaState ? agendaState.value : null

  if (!value) {
    if (agendaState.status === 'loading' || agendaState.status === 'idle') {
      return <PortalState kind="loading" title="Carregando agenda" />
    }
    const errMsg =
      agendaState.status === 'error'
        ? agendaState.error.message
        : 'Falha técnica ao consultar os agendamentos.'
    return (
      <PortalState
        kind="error"
        title="Não foi possível carregar a agenda"
        description={errMsg || 'Falha técnica ao consultar os agendamentos.'}
        onRetry={onRetry}
      />
    )
  }

  if (value.agendamentos.length === 0) {
    return (
      <PortalState
        kind="empty"
        title="Nenhum agendamento"
        description="Voce nao tem agendamentos neste periodo."
      />
    )
  }

  return (
    <div className="space-y-3">
      {agendaState.status === 'stale' && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {agendaState.error.message} Exibindo os últimos agendamentos carregados.{' '}
          <button type="button" onClick={onRetry} className="underline font-semibold">
            Tentar novamente
          </button>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {value.agendamentos.map(item => {
          const canOperate = item.status === 'agendado' || item.status === 'confirmado'
          const isBlock = item.status === 'bloqueado' || item.status === 'bloqueio'
          return (
            <div
              key={item.id}
              className="min-w-0 bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="bg-[#F28482]/10 rounded-xl px-3 py-2 text-center shrink-0">
                  <p className="text-sm font-bold text-[#F28482]">{item.horario}</p>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{item.cliente}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {isBlock ? item.observacoes || 'Bloqueio de Horario' : item.servico}
                  </p>
                  {item.duracaoMinutos && (
                    <p className="text-[10px] text-gray-400">{item.duracaoMinutos} min</p>
                  )}
                  {item.adicionais.length > 0 && (
                    <p className="text-[10px] text-gray-400 truncate mt-0.5">
                      +{item.adicionais.map(extra => extra.nome).join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <StatusBadge status={item.status} />
                  {!isBlock && (
                    <p className="text-xs font-bold text-gray-700">{formatarMoeda(item.preco)}</p>
                  )}
                </div>
              </div>

              {canOperate && (onCloseAppointment || onCancelAppointment) && (
                <div className="pt-2 border-t border-gray-100 flex items-center justify-end gap-2">
                  {onCloseAppointment && (
                    <button
                      type="button"
                      onClick={() => onCloseAppointment(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-green-50 text-green-700 border border-green-200 text-xs font-semibold hover:bg-green-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Fechar Comanda
                    </button>
                  )}
                  {onCancelAppointment && (
                    <button
                      type="button"
                      onClick={() => onCancelAppointment(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export interface ProfessionalPortalViewProps {
  meState: ReadState<ProfessionalPortalMe>
  dayAgendaState: ReadState<ProfessionalAgendaResponse>
  civilDate: string
  onSelectCivilDate: (civilDate: string) => void
  onRetryMe: () => void
  onRetryAgenda: () => void
  onCloseAppointment?: (item: ProfessionalAgendaItem) => void
  onCancelAppointment?: (item: ProfessionalAgendaItem) => void
  closingSlot?: React.ReactNode
}

export function ProfessionalPortalView({
  meState,
  dayAgendaState,
  civilDate,
  onSelectCivilDate,
  onRetryMe,
  onRetryAgenda,
  onCloseAppointment,
  onCancelAppointment,
  closingSlot,
}: ProfessionalPortalViewProps) {
  const meValue = 'value' in meState ? meState.value : null
  const diagnosis = classifyProfessionalPortalFailure(meState)

  // Sem meValue ou se perfil está inativo: nunca renderiza saldo R$ 0 falso
  if (!meValue) {
    if (meState.status === 'loading' || meState.status === 'idle') {
      return <PortalState kind="loading" title="Carregando portal" />
    }
    return (
      <PortalState
        kind="error"
        title={diagnosis?.title ?? 'Não foi possível carregar o portal'}
        description={diagnosis?.description}
        onRetry={onRetryMe}
      />
    )
  }

  if (diagnosis?.kind === 'inactive-profile') {
    return (
      <PortalState
        kind="error"
        title={diagnosis.title}
        description={diagnosis.description}
        onRetry={onRetryMe}
      />
    )
  }

  const personalPath = buildPersonalBookingPath(meValue)

  return (
    <div className="space-y-4">
      <header className="border-b border-gray-100 bg-white px-4 py-4">
        <p className="text-xs text-gray-400 font-medium">{meValue.salao.nome}</p>
        <h1 className="text-xl font-bold text-gray-900 mt-0.5">
          Olá, <span className="text-[#F28482]">{meValue.profissional.nome}</span>
        </h1>
        <p className="text-xs text-gray-500 mt-1" data-testid="personal-booking-path">
          Link pessoal: {personalPath}
        </p>
      </header>

      {diagnosis && meState.status === 'stale' && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <strong>{diagnosis.title}:</strong> {diagnosis.description}{' '}
          <button type="button" onClick={onRetryMe} className="underline font-semibold">
            Atualizar
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <Calendar className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{meValue.resumo.agendamentosHoje}</p>
          <p className="text-[10px] text-gray-400">Hoje</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <Clock className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{meValue.resumo.totalAtendidos}</p>
          <p className="text-[10px] text-gray-400">Atendidos</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <DollarSign className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900" data-testid="portal-balance">
            {formatarMoeda(meValue.resumo.saldoAPagar)}
          </p>
          <p className="text-[10px] text-gray-400">A receber</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">Agenda</h2>
        <input
          type="date"
          aria-label="Data da agenda"
          value={civilDate}
          onChange={e => onSelectCivilDate(e.target.value)}
          className="min-h-10 rounded-xl border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
        />
      </div>

      <ProfessionalAgendaList
        agendaState={dayAgendaState}
        onRetry={onRetryAgenda}
        onCloseAppointment={onCloseAppointment}
        onCancelAppointment={onCancelAppointment}
      />

      {closingSlot}
    </div>
  )
}
