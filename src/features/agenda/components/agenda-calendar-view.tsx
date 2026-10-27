'use client'

import { useMemo } from 'react'
import { Ban, Calendar, ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ReadState } from '@/features/shared/feedback/read-state'
import type { AgendaDayItem, AgendaDayResponse, AgendaMonthResponse } from '../clients/agenda-client'
import { buildCalendarGridCells, generateCivilTimeSlots } from '../clients/agenda-read-controller'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'] as const
const MESES = [
  'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const

const fmt = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const valueOf = <T,>(state: ReadState<T>): T | null => ('value' in state ? state.value : null)
const errorOf = (state: ReadState<unknown>): string =>
  state.status === 'error' || state.status === 'stale'
    ? state.error.message || 'Não foi possível carregar os dados da agenda.'
    : ''

export interface AgendaCalendarViewProps {
  year: number
  monthIndex: number
  selectedDay: number
  todayCivilDate?: string
  isDay: boolean
  monthState: ReadState<AgendaMonthResponse>
  dayState: ReadState<AgendaDayResponse>
  horaAbertura?: number
  horaFechamento?: number
  cancellingId?: string | null
  onNavigateMonth: (delta: number) => void
  onSelectDay: (day: number) => void
  onRetryMonth: () => void
  onRetryDay: () => void
  onOpenSlot: (slotHora: string) => void
  onCancelAppointment?: (appointmentId: string) => void
}

function statusBadgeClass(status: string, isDay: boolean) {
  if (status === 'finalizado') return isDay ? 'bg-green-100 text-green-700' : 'bg-green-900/30 text-green-400'
  if (status === 'cancelado') return isDay ? 'bg-red-100 text-red-600' : 'bg-red-900/30 text-red-400'
  if (status === 'bloqueado' || status === 'bloqueio') return isDay ? 'bg-purple-100 text-purple-700' : 'bg-purple-900/30 text-purple-400'
  return isDay ? 'bg-amber-100 text-amber-700' : 'bg-amber-900/30 text-amber-400'
}

export function AgendaCalendarView({
  year,
  monthIndex,
  selectedDay,
  todayCivilDate,
  isDay,
  monthState,
  dayState,
  horaAbertura = 480,
  horaFechamento = 1200,
  cancellingId = null,
  onNavigateMonth,
  onSelectDay,
  onRetryMonth,
  onRetryDay,
  onOpenSlot,
  onCancelAppointment,
}: AgendaCalendarViewProps) {
  const monthValue = valueOf(monthState)
  const monthError = errorOf(monthState)
  const dayValue = valueOf(dayState)
  const dayError = errorOf(dayState)

  const highlightedDays = useMemo(() => new Set(monthValue?.dias ?? []), [monthValue])
  const cells = useMemo(() => buildCalendarGridCells(year, monthIndex), [year, monthIndex])
  const slots = useMemo(() => generateCivilTimeSlots(horaAbertura, horaFechamento), [horaAbertura, horaFechamento])

  const appointments = dayValue?.agendamentos ?? []
  const slotsGrid = useMemo(() => {
    const map = new Map<string, AgendaDayItem[]>()
    for (const item of appointments) {
      const existing = map.get(item.horario) ?? []
      existing.push(item)
      map.set(item.horario, existing)
    }
    return map
  }, [appointments])

  const currentMonthPrefix = `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}`
  const todayDayNumber = todayCivilDate?.startsWith(currentMonthPrefix)
    ? Number(todayCivilDate.slice(8, 10))
    : null

  return (
    <div className="space-y-5">
      <Card className={`border-0 shadow-sm ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => onNavigateMonth(-1)}
              className={`p-1.5 rounded-lg transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
            >
              <ChevronLeft className={`h-5 w-5 ${isDay ? 'text-gray-500' : 'text-gray-400'}`} />
            </button>
            <span className={`text-sm font-bold ${isDay ? 'text-gray-900' : 'text-white'}`}>
              {MESES[monthIndex]} {year}
            </span>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => onNavigateMonth(1)}
              className={`p-1.5 rounded-lg transition-colors ${isDay ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
            >
              <ChevronRight className={`h-5 w-5 ${isDay ? 'text-gray-500' : 'text-gray-400'}`} />
            </button>
          </div>

          {monthError && (
            <p role="alert" className="text-xs text-destructive">
              {monthError}{' '}
              {monthValue && 'Os destaques do mês podem estar desatualizados. '}
              <button type="button" className="underline" onClick={onRetryMonth}>
                Atualizar mês
              </button>
            </p>
          )}

          <div className="grid grid-cols-7 gap-1">
            {DIAS.map(label => (
              <div key={label} className={`text-center text-xs font-medium py-1 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                {label}
              </div>
            ))}
            {cells.map((day, idx) => {
              if (day === null) return <div key={`empty-${idx}`} />
              const hasAppointment = highlightedDays.has(day)
              const isSelected = day === selectedDay
              const isToday = todayDayNumber === day
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onSelectDay(day)}
                  aria-pressed={isSelected}
                  className={`relative text-sm py-2.5 rounded-xl transition-all font-medium ${
                    isSelected
                      ? 'bg-[#907AD6] text-white'
                      : isDay
                        ? 'text-gray-700 hover:bg-gray-100'
                        : 'text-gray-300 hover:bg-white/10'
                  }`}
                >
                  {day}
                  {hasAppointment && !isSelected && (
                    <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#907AD6]" />
                  )}
                  {isToday && !isSelected && (
                    <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#F28482]" />
                  )}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card className={`border-0 shadow-sm ${isDay ? 'bg-white' : 'bg-[#252830]'}`}>
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#907AD6]" />
            <CardTitle className={`text-base font-semibold ${isDay ? 'text-gray-900' : 'text-white'}`}>
              {String(selectedDay).padStart(2, '0')}/{String(monthIndex + 1).padStart(2, '0')}/{year}
            </CardTitle>
            {dayValue && (
              <Badge variant="secondary" className="text-xs bg-[#907AD6]/10 text-[#907AD6] border-0 font-medium">
                {appointments.length}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-3">
          {dayError && (
            <p role="alert" className="text-sm text-destructive">
              {dayError}{' '}
              {dayValue && 'Os horários exibidos podem estar desatualizados. '}
              <button type="button" className="underline" onClick={onRetryDay}>
                Tentar novamente
              </button>
            </p>
          )}

          {!dayValue ? (
            dayState.status === 'loading' || dayState.status === 'idle' ? (
              <div role="status" className="flex items-center justify-center gap-2 py-8 text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-[#907AD6]" />
                <span>Carregando agenda do dia…</span>
              </div>
            ) : (
              <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                Agenda do dia indisponível. Atualize para visualizar os horários.
              </p>
            )
          ) : (
            <>
              {dayState.status === 'refreshing' && (
                <p role="status" className="text-xs text-muted-foreground">
                  Atualizando agenda do dia…
                </p>
              )}
              <div className="space-y-1">
                {slots.map(slot => {
                  const items = slotsGrid.get(slot)
                  const hasItems = Boolean(items && items.length > 0)
                  return (
                    <div key={slot} className="flex items-center min-h-[32px]">
                      <span className={`text-[11px] font-mono font-medium w-12 shrink-0 ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                        {slot}
                      </span>
                      {hasItems ? (
                        <div className="flex-1 flex flex-wrap gap-1.5">
                          {items!.map(item => (
                            <div
                              key={item.id}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs flex-1 min-w-0 transition-colors ${
                                item.status === 'finalizado'
                                  ? isDay
                                    ? 'bg-green-50 border border-green-100'
                                    : 'bg-green-900/10 border border-green-900/20'
                                  : isDay
                                    ? 'bg-[#907AD6]/5 border border-[#907AD6]/20'
                                    : 'bg-[#907AD6]/10 border border-[#907AD6]/30'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className={`text-xs font-semibold truncate ${isDay ? 'text-gray-800' : 'text-gray-200'}`}>
                                  {item.cliente}
                                </p>
                                <p className={`text-[10px] truncate ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
                                  {item.profissional} &middot;{' '}
                                  {item.status === 'bloqueado' ? item.observacoes || 'Bloqueio de Horario' : item.servico}
                                  {item.duracaoMinutos ? ` · ${item.duracaoMinutos}min` : ''}
                                </p>
                              </div>
                              <div className="text-right shrink-0 flex items-center gap-1.5">
                                <div>
                                  <p className={`text-[11px] font-bold ${isDay ? 'text-gray-800' : 'text-white'}`}>
                                    {item.status === 'bloqueado' ? '—' : fmt(item.preco)}
                                  </p>
                                  <span className={`text-[9px] px-1.5 py-0 rounded-full font-medium ${statusBadgeClass(item.status, isDay)}`}>
                                    {item.status}
                                  </span>
                                </div>
                                {item.status === 'agendado' && onCancelAppointment && (
                                  <button
                                    type="button"
                                    onClick={event => {
                                      event.stopPropagation()
                                      onCancelAppointment(item.id)
                                    }}
                                    disabled={cancellingId === item.id}
                                    className={`p-1 rounded-lg transition-colors ${
                                      isDay
                                        ? 'hover:bg-red-50 text-gray-300 hover:text-red-500'
                                        : 'hover:bg-red-900/20 text-gray-600 hover:text-red-400'
                                    }`}
                                    title="Cancelar"
                                  >
                                    {cancellingId === item.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Ban className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenSlot(slot)}
                          className={`flex-1 min-h-[32px] rounded-lg border border-dashed transition-all text-center text-xs font-medium flex items-center justify-center gap-1 ${
                            isDay
                              ? 'border-gray-200 text-gray-300 hover:border-[#907AD6]/40 hover:text-[#907AD6]/60 hover:bg-[#907AD6]/5'
                              : 'border-white/10 text-gray-600 hover:border-[#264653]/60 hover:text-[#5BA4C9]/80 hover:bg-[#264653]/20'
                          }`}
                        >
                          <Plus className="h-3 w-3" /> Agendar
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
