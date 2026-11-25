'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import { getSessionCommandStore } from '@/features/shared/commands/session-command-storage'
import type { CommandScope, StoragePort } from '@/features/shared/commands/command-intent'
import { getClosingRecoveryAppointment } from '../api/fechamento-client'
import type { ClosingAppointment, ClosingRecoveryAppointment } from '../api/fechamento-contract'

const COMMAND_PREFIX = 'fechou:command-intent:v1:'

/** Lists active close lanes for exactly one authenticated session scope. */
export function pendingClosingAppointmentIds(scope: CommandScope, storage: StoragePort = window.sessionStorage): string[] {
  const prefix = `${COMMAND_PREFIX}${encodeURIComponent(scope.salonId)}:${encodeURIComponent(scope.userId)}:`
  const lanes: string[] = []
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (!key?.startsWith(prefix)) continue
    let lane: string
    try { lane = decodeURIComponent(key.slice(prefix.length)) } catch { throw new Error('Há uma intenção de fechamento que precisa ser recuperada.') }
    if (!lane.startsWith('closing:')) continue
    const appointmentId = lane.slice('closing:'.length)
    if (!appointmentId) throw new Error('Há uma intenção de fechamento sem agendamento válido.')
    const intent = getSessionCommandStore().get(scope, lane)
    if (!intent) continue
    if (intent.state === 'prepared' || intent.state === 'sending' || intent.state === 'uncertain') {
      if (intent.payload.agendamentoId !== appointmentId) throw new Error('A intenção de fechamento não corresponde ao agendamento salvo. Reabra a sessão para reconciliar.')
      lanes.push(appointmentId)
    }
  }
  return [...new Set(lanes)]
}

export type ClosingRecoveryPanelProps = {
  scope: CommandScope | null
  revision: number
  onResume: (appointment: ClosingAppointment) => void
}

type Recovered = { appointment: ClosingRecoveryAppointment; pending: boolean }
type RecoveryView = { scopeKey: string; items: Recovered[]; error: string | null; loading: boolean }

function currentScopeKey(scope: CommandScope | null) {
  return scope ? `${encodeURIComponent(scope.salonId)}:${encodeURIComponent(scope.userId)}` : 'no-session'
}

export function ClosingRecoveryPanel({ scope, revision, onResume }: ClosingRecoveryPanelProps) {
  const [view, setView] = useState<RecoveryView>({ scopeKey: '', items: [], error: null, loading: false })
  const refreshGeneration = useRef(0)
  const activeController = useRef<AbortController | null>(null)
  const scopeKey = currentScopeKey(scope)

  const load = useCallback(async (signal: AbortSignal, isCurrent: () => boolean) => {
    setView({ scopeKey, items: [], error: null, loading: true })
    try {
      if (!scope) {
        if (isCurrent()) setView({ scopeKey, items: [], error: null, loading: false })
        return
      }
      const ids = pendingClosingAppointmentIds(scope)
      const results = await Promise.allSettled(ids.map(id => getClosingRecoveryAppointment(id, signal)))
      if (!isCurrent()) return
      const recovered: Recovered[] = []
      const failures: string[] = []
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') recovered.push({ appointment: result.value, pending: true })
        else failures.push(`Atendimento ${ids[index]}: ${result.reason instanceof Error ? result.reason.message : 'não foi possível recuperar.'}`)
      })
      setView({ scopeKey, items: recovered, error: failures.length ? failures.join(' ') : null, loading: false })
    } catch (failure) {
      if (!isCurrent()) return
      setView({ scopeKey, items: [], error: failure instanceof Error ? failure.message : 'Não foi possível ler os fechamentos pendentes.', loading: false })
    } finally {
      if (isCurrent()) setView(previous => previous.scopeKey === scopeKey ? { ...previous, loading: false } : previous)
    }
  }, [scope?.salonId, scope?.userId, scopeKey])

  useEffect(() => {
    const controller = new AbortController()
    activeController.current = controller
    const generation = ++refreshGeneration.current
    const isCurrent = () => refreshGeneration.current === generation && !controller.signal.aborted
    queueMicrotask(() => { if (isCurrent()) void load(controller.signal, isCurrent) })
    return () => {
      controller.abort()
      if (activeController.current === controller) activeController.current = null
    }
  }, [load, revision])

  const retry = () => {
    activeController.current?.abort()
    const controller = new AbortController()
    activeController.current = controller
    const generation = ++refreshGeneration.current
    queueMicrotask(() => {
      if (refreshGeneration.current === generation && !controller.signal.aborted) {
        void load(controller.signal, () => refreshGeneration.current === generation && !controller.signal.aborted)
      }
    })
  }

  const visible = view.scopeKey === scopeKey ? view : { scopeKey, items: [], error: null, loading: Boolean(scope) }
  if (!visible.items.length && !visible.error && !visible.loading) return null
  const button = cn('inline-flex min-h-11 items-center rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink hover:bg-ink/10', focusRing)
  return <section aria-label="Fechamentos pendentes" aria-live="polite" className="mt-4 flex flex-col gap-3 rounded-tile bg-tile p-4 shadow-lift ring-1 ring-inset ring-amber/40">
    <div>
      <h2 className="text-title-sm font-semibold text-ink">Fechamento pendente</h2>
      <p className="text-label text-ink-2">Uma tentativa anterior precisa ser conferida antes de iniciar outro fechamento desse atendimento.</p>
    </div>
    {visible.loading && <p role="status" className="flex items-center gap-2 text-body-sm text-ink-2"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Verificando atendimentos…</p>}
    {visible.items.map(({ appointment }) => <div key={appointment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-tile-2 p-3">
      <div className="min-w-0 text-body-sm">
        <p className="font-semibold text-ink">{appointment.client} · {appointment.service}</p>
        <p className="text-ink-2">Status atual: {appointment.status}</p>
      </div>
      <button type="button" className={cn(button, 'bg-tile')} onClick={() => onResume({
        id: appointment.id, client: appointment.client, service: appointment.service,
        serviceId: appointment.serviceId, price: appointment.price, additions: appointment.additions,
      })}>Retomar fechamento</button>
    </div>)}
    {visible.error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-body-sm text-red-ink">
      <p className="flex min-w-0 items-start gap-2"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{visible.error}</p>
      <button type="button" className={button} onClick={retry}>Tentar recuperar</button>
    </div>}
  </section>
}
