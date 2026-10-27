import { createReadController } from '@/features/shared/feedback/read-controller'
import type { ReadState } from '@/features/shared/feedback/read-state'
import {
  formatCivilDateString,
  loadAgendaDay,
  loadAgendaMonth,
  type AgendaDayResponse,
  type AgendaMonthResponse,
} from './agenda-client'

export type AgendaReadBlock<T> = {
  readonly state: ReadState<T>
  refresh(): Promise<void>
  cancel(): void
}

export function createAgendaReadBlock<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  onChange: (state: ReadState<T>) => void,
  now?: () => Date,
): AgendaReadBlock<T> {
  const controller = createReadController<T>(now)
  let requestId = 0
  let active: AbortController | null = null

  const refresh = async () => {
    active?.abort()
    const abort = new AbortController()
    active = abort
    const id = controller.begin()
    requestId = id
    onChange(controller.getState())
    try {
      const value = await fetcher(abort.signal)
      if (id !== requestId || abort.signal.aborted) return
      controller.succeed(id, value)
    } catch (error) {
      if (id !== requestId || abort.signal.aborted) return
      controller.fail(id, error)
    }
    if (id === requestId) onChange(controller.getState())
  }

  return {
    get state() {
      return controller.getState()
    },
    refresh,
    cancel: () => {
      requestId += 1
      active?.abort()
      active = null
    },
  }
}

export interface AgendaCalendarSelection {
  readonly year: number
  readonly monthIndex: number
  readonly day: number
  readonly civilDate: string
}

export function buildCalendarGridCells(year: number, monthIndex: number): (number | null)[] {
  // Uses UTC civil calendar math so browser timezone offsets never shift month boundaries.
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
  const totalDays = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const cells: (number | null)[] = []
  for (let index = 0; index < firstWeekday; index += 1) cells.push(null)
  for (let day = 1; day <= totalDays; day += 1) cells.push(day)
  return cells
}

export function shiftCalendarMonth(year: number, monthIndex: number, delta: number): AgendaCalendarSelection {
  const shifted = new Date(Date.UTC(year, monthIndex + delta, 1))
  const nextYear = shifted.getUTCFullYear()
  const nextMonth = shifted.getUTCMonth()
  return {
    year: nextYear,
    monthIndex: nextMonth,
    day: 1,
    civilDate: formatCivilDateString(nextYear, nextMonth, 1),
  }
}

export function generateCivilTimeSlots(horaAbertura = 480, horaFechamento = 1200): string[] {
  const slots: string[] = []
  for (let minute = horaAbertura; minute < horaFechamento; minute += 30) {
    const h = Math.floor(minute / 60)
    const m = minute % 60
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
  }
  return slots
}

export const agendaFetchers = {
  month: (year: number, monthIndex: number, signal: AbortSignal): Promise<AgendaMonthResponse> =>
    loadAgendaMonth(year, monthIndex, signal),
  day: (civilDate: string, signal: AbortSignal): Promise<AgendaDayResponse> =>
    loadAgendaDay(civilDate, signal),
}
