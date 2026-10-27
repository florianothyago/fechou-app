'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CommandIntentStore, type CommandIntent, type CommandPayload, type CommandScope, type CommandState } from './command-intent'
import { getSessionCommandStore } from './session-command-storage'
import { HttpError } from '../http/http-error'

export type CommandControllerStatus = 'idle' | CommandState

export type UseCommandControllerOptions<TReceipt> = {
  /** Identidade autenticada fornecida pelo servidor; null bloqueia recovery e envio. */
  scope: CommandScope | null
  /** Identifica ação+entidade, sem incluir credenciais ou URL externa. */
  lane: string
  allowedFields: readonly string[]
  /** Optional store override for hosts that provide their own command persistence. */
  store?: CommandIntentStore
  /** Deve retornar somente após validar o recibo da resposta. */
  send: (payload: Readonly<CommandPayload>, key: string, signal: AbortSignal) => Promise<TReceipt>
  /** Atualizações auxiliares (ex.: refresh) não alteram o resultado confirmado. */
  onConfirmed?: (receipt: TReceipt) => void | Promise<void>
}

export type CommandController<TReceipt> = {
  status: CommandControllerStatus
  hydrated: boolean
  intent: CommandIntent | null
  receipt: TReceipt | null
  error: Error | null
  refreshError: Error | null
  execute(payload: CommandPayload): Promise<void>
  retry(): Promise<void>
  clear(): void
}

type ViewState<TReceipt> = {
  scopeKey: string
  hydrated: boolean
  intent: CommandIntent | null
  receipt: TReceipt | null
  error: Error | null
  refreshError: Error | null
}

function scopeKey(scope: CommandScope | null, lane: string): string {
  return scope ? `${encodeURIComponent(scope.salonId)}:${encodeURIComponent(scope.userId)}:${encodeURIComponent(lane)}` : 'no-authenticated-scope'
}

function asError(error: unknown): Error {
  if (error instanceof Error) return error
  return new Error('A operação não pôde ser concluída.')
}

function isUncertainFailure(error: unknown): boolean {
  if (!(error instanceof HttpError)) return true
  return error.kind === 'network' || error.kind === 'aborted' || error.kind === 'server' || error.kind === 'invalid-response' || error.kind === 'http'
}

/** Controla uma intenção durável por aba e ignora respostas de escopo anterior. */
export function useCommandController<TReceipt>(options: UseCommandControllerOptions<TReceipt>): CommandController<TReceipt> {
  const { scope, lane, allowedFields, send, onConfirmed } = options
  const currentKey = scopeKey(scope, lane)
  const optionsRef = useRef(options)
  optionsRef.current = options
  const generationRef = useRef(0)
  const activeRef = useRef<{ key: string; scope: CommandScope; lane: string; payload: Readonly<CommandPayload>; abort: AbortController } | null>(null)
  const [view, setView] = useState<ViewState<TReceipt>>({ scopeKey: currentKey, hydrated: false, intent: null, receipt: null, error: null, refreshError: null })

  const publish = useCallback((expectedKey: string, update: (previous: ViewState<TReceipt>) => ViewState<TReceipt>, expectedGeneration?: number) => {
    if (expectedGeneration !== undefined && generationRef.current !== expectedGeneration) return
    if (scopeKey(optionsRef.current.scope, optionsRef.current.lane) !== expectedKey) return
    setView(previous => previous.scopeKey === expectedKey ? update(previous) : previous)
  }, [])

  useEffect(() => {
    generationRef.current += 1
    activeRef.current?.abort.abort()
    activeRef.current = null
    const generation = generationRef.current
    let disposed = false
    queueMicrotask(() => {
      if (disposed || generation !== generationRef.current) return
      if (!scope) {
        setView({ scopeKey: currentKey, hydrated: true, intent: null, receipt: null, error: null, refreshError: null })
        return
      }
      try {
        const recovered = (optionsRef.current.store ?? getSessionCommandStore()).get(scope, lane)
        // Terminal state is only a same-mount receipt/feedback. The intent store retains it in
        // memory so prepare() can enforce a fresh key, but remount starts a new legitimate action.
        const intent = recovered && (recovered.state === 'confirmed' || recovered.state === 'rejected') ? null : recovered
        if (!disposed && generation === generationRef.current) setView({ scopeKey: currentKey, hydrated: true, intent, receipt: null, error: null, refreshError: null })
      } catch (error) {
        if (!disposed && generation === generationRef.current) setView({ scopeKey: currentKey, hydrated: true, intent: null, receipt: null, error: asError(error), refreshError: null })
      }
    })
    return () => {
      disposed = true
      generationRef.current += 1
      activeRef.current?.abort.abort()
    }
  }, [currentKey, lane, scope?.salonId, scope?.userId])

  const run = useCallback(async (retry: boolean, payloadInput?: CommandPayload) => {
    const current = optionsRef.current
    const selectedScope = current.scope
    const keyForScope = scopeKey(selectedScope, current.lane)
    const runGeneration = generationRef.current
    if (!selectedScope || view.scopeKey !== keyForScope || !view.hydrated) return
    if (activeRef.current) return
    let intent = view.intent
    const store = current.store ?? getSessionCommandStore()
    try {
      if (!retry) {
        if (!payloadInput) return
        intent = store.prepare(selectedScope, current.lane, payloadInput, current.allowedFields)
      } else if (!intent || !['uncertain', 'prepared'].includes(intent.state)) {
        return
      }
      if (!intent) return
      const sending = store.markSending(selectedScope, current.lane, intent.key)
      const abort = new AbortController()
      const runId = { key: intent.key, scope: selectedScope, lane: current.lane, payload: sending.payload, abort }
      activeRef.current = runId
      publish(keyForScope, previous => ({ ...previous, intent: sending, receipt: null, error: null, refreshError: null }), runGeneration)
      let receipt: TReceipt
      try {
        receipt = await optionsRef.current.send(sending.payload, sending.key, abort.signal)
      } catch (error) {
        if (error instanceof HttpError && (error.kind === 'unauthenticated' || error.kind === 'forbidden')) {
          try { store.clearScope(selectedScope) } catch { /* UI stays scrubbed even if browser storage cleanup fails. */ }
          if (activeRef.current === runId) activeRef.current = null
          publish(keyForScope, previous => ({ ...previous, intent: null, receipt: null, error: asError(error), refreshError: null }), runGeneration)
          return
        }
        if (isUncertainFailure(error)) {
          let uncertain: CommandIntent
          let visibleError = error
          try {
            uncertain = store.markUncertain(selectedScope, current.lane, sending.key)
          } catch (persistenceError) {
            // The store preserves uncertainty in memory even when sessionStorage fails.
            uncertain = store.get(selectedScope, current.lane) ?? sending
            visibleError = persistenceError
          }
          publish(keyForScope, previous => ({ ...previous, intent: uncertain, receipt: null, error: asError(visibleError) }), runGeneration)
        } else {
          const rejected = store.reject(selectedScope, current.lane, sending.key).intent
          publish(keyForScope, previous => ({ ...previous, intent: rejected, receipt: null, error: asError(error) }), runGeneration)
        }
        return
      } finally {
        if (activeRef.current === runId) activeRef.current = null
      }

      const confirmed = store.confirm(selectedScope, current.lane, sending.key).intent
      publish(keyForScope, previous => ({ ...previous, intent: confirmed, receipt, error: null, refreshError: null }), runGeneration)
      if (runGeneration !== generationRef.current || scopeKey(optionsRef.current.scope, optionsRef.current.lane) !== keyForScope) return
      try {
        await optionsRef.current.onConfirmed?.(receipt)
      } catch (error) {
        publish(keyForScope, previous => ({ ...previous, intent: confirmed, receipt, error: null, refreshError: asError(error) }), runGeneration)
      }
    } catch (error) {
      // Falhas antes de chamar send (por exemplo, sessionStorage indisponível) não são resultado incerto.
      publish(keyForScope, previous => ({ ...previous, intent, error: asError(error) }), runGeneration)
    }
  }, [publish, view.hydrated, view.intent, view.scopeKey])

  const execute = useCallback((payload: CommandPayload) => run(false, payload), [run])
  const retry = useCallback(() => run(true), [run])
  const clear = useCallback(() => {
    const selectedScope = optionsRef.current.scope
    if (!selectedScope || !view.hydrated || !view.intent || ['prepared', 'sending', 'uncertain'].includes(view.intent.state)) return
    publish(scopeKey(selectedScope, optionsRef.current.lane), previous => ({ ...previous, intent: null, receipt: null, error: null, refreshError: null }))
  }, [publish, view.hydrated, view.intent])

  const visible = view.scopeKey === currentKey ? view : { scopeKey: currentKey, hydrated: false, intent: null, receipt: null, error: null, refreshError: null }
  return {
    status: visible.intent?.state ?? 'idle', hydrated: visible.hydrated, intent: visible.intent,
    receipt: visible.receipt, error: visible.error, refreshError: visible.refreshError, execute, retry, clear,
  }
}

