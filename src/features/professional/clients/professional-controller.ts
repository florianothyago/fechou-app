import { createReadController } from '@/features/shared/feedback/read-controller'
import type { ReadState } from '@/features/shared/feedback/read-state'
import {
  loadProfessionalAgendaByDate,
  loadProfessionalAgendaByPeriod,
  loadProfessionalPortalMe,
  type ProfessionalAgendaResponse,
  type ProfessionalPortalMe,
} from './professional-client'

export interface ProfessionalPortalState {
  readonly civilDate: string
  readonly periodRange: { readonly inicio: string; readonly fim: string }
  readonly meState: ReadState<ProfessionalPortalMe>
  readonly dayAgendaState: ReadState<ProfessionalAgendaResponse>
  readonly periodAgendaState: ReadState<ProfessionalAgendaResponse>
}

export interface ProfessionalPortalController {
  getState(): ProfessionalPortalState
  refreshMe(): Promise<ProfessionalPortalState>
  selectCivilDate(civilDate: string): Promise<ProfessionalPortalState>
  refreshDayAgenda(): Promise<ProfessionalPortalState>
  selectPeriodRange(inicio: string, fim: string): Promise<ProfessionalPortalState>
  cancelAll(): void
}

export interface ProfessionalPortalControllerDeps {
  initialCivilDate: string
  initialPeriodRange?: { inicio: string; fim: string }
  fetchMe?: (signal?: AbortSignal) => Promise<ProfessionalPortalMe>
  fetchDayAgenda?: (civilDate: string, signal?: AbortSignal) => Promise<ProfessionalAgendaResponse>
  fetchPeriodAgenda?: (
    params: { inicio: string; fim: string },
    signal?: AbortSignal,
  ) => Promise<ProfessionalAgendaResponse>
  onChange?: (state: ProfessionalPortalState) => void
  now?: () => Date
}

/**
 * Controla as leituras do portal profissional (perfil/saldo, agenda do dia e histórico por período).
 * Nunca expõe saldo zero antes de resposta válida e descarta respostas fora de ordem ao trocar datas.
 */
export function createProfessionalPortalController(
  deps: ProfessionalPortalControllerDeps,
): ProfessionalPortalController {
  const fetchMe = deps.fetchMe ?? loadProfessionalPortalMe
  const fetchDayAgenda = deps.fetchDayAgenda ?? loadProfessionalAgendaByDate
  const fetchPeriodAgenda = deps.fetchPeriodAgenda ?? loadProfessionalAgendaByPeriod

  const meRead = createReadController<ProfessionalPortalMe>(deps.now)
  let dayRead = createReadController<ProfessionalAgendaResponse>(deps.now)
  let periodRead = createReadController<ProfessionalAgendaResponse>(deps.now)

  let civilDate = deps.initialCivilDate
  let periodRange = deps.initialPeriodRange ?? {
    inicio: deps.initialCivilDate,
    fim: deps.initialCivilDate,
  }

  let meAbort: AbortController | null = null
  let dayAbort: AbortController | null = null
  let periodAbort: AbortController | null = null

  let meSeq = 0
  let daySeq = 0
  let periodSeq = 0

  const snapshot = (): ProfessionalPortalState => ({
    civilDate,
    periodRange,
    meState: meRead.getState(),
    dayAgendaState: dayRead.getState(),
    periodAgendaState: periodRead.getState(),
  })

  const notify = (): ProfessionalPortalState => {
    const next = snapshot()
    deps.onChange?.(next)
    return next
  }

  const refreshMe = async (): Promise<ProfessionalPortalState> => {
    meAbort?.abort()
    const abort = new AbortController()
    meAbort = abort
    const seq = ++meSeq
    const reqId = meRead.begin()
    notify()

    try {
      const value = await fetchMe(abort.signal)
      if (seq !== meSeq || abort.signal.aborted) return snapshot()
      meRead.succeed(reqId, value)
    } catch (error) {
      if (seq !== meSeq || abort.signal.aborted) return snapshot()
      meRead.fail(reqId, error)
    }
    return notify()
  }

  const refreshDayAgenda = async (): Promise<ProfessionalPortalState> => {
    dayAbort?.abort()
    const abort = new AbortController()
    dayAbort = abort
    const seq = ++daySeq
    const reqId = dayRead.begin()
    notify()

    try {
      const value = await fetchDayAgenda(civilDate, abort.signal)
      if (seq !== daySeq || abort.signal.aborted) return snapshot()
      dayRead.succeed(reqId, value)
    } catch (error) {
      if (seq !== daySeq || abort.signal.aborted) return snapshot()
      dayRead.fail(reqId, error)
    }
    return notify()
  }

  const refreshPeriodAgenda = async (): Promise<ProfessionalPortalState> => {
    periodAbort?.abort()
    const abort = new AbortController()
    periodAbort = abort
    const seq = ++periodSeq
    const reqId = periodRead.begin()
    notify()

    try {
      const value = await fetchPeriodAgenda(periodRange, abort.signal)
      if (seq !== periodSeq || abort.signal.aborted) return snapshot()
      periodRead.succeed(reqId, value)
    } catch (error) {
      if (seq !== periodSeq || abort.signal.aborted) return snapshot()
      periodRead.fail(reqId, error)
    }
    return notify()
  }

  return {
    getState: snapshot,
    refreshMe,

    async selectCivilDate(nextDate) {
      if (nextDate !== civilDate) {
        civilDate = nextDate
        // Reinicia controlador do dia para não exibir agenda de data anterior enquanto carrega a nova
        daySeq += 1
        dayAbort?.abort()
        dayAbort = null
        dayRead = createReadController<ProfessionalAgendaResponse>(deps.now)
      }
      return refreshDayAgenda()
    },

    refreshDayAgenda,

    async selectPeriodRange(inicio, fim) {
      if (inicio !== periodRange.inicio || fim !== periodRange.fim) {
        periodRange = { inicio, fim }
        periodSeq += 1
        periodAbort?.abort()
        periodAbort = null
        periodRead = createReadController<ProfessionalAgendaResponse>(deps.now)
      }
      return refreshPeriodAgenda()
    },

    cancelAll() {
      meSeq += 1
      daySeq += 1
      periodSeq += 1
      meAbort?.abort()
      dayAbort?.abort()
      periodAbort?.abort()
      meAbort = null
      dayAbort = null
      periodAbort = null
    },
  }
}
