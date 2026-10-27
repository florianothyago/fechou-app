import { asReadFailure, initialReadState, reduceReadState } from './read-state'
import type { ReadFailure, ReadState } from './read-state'

export interface ReadController<T> {
  getState(): ReadState<T>
  /** Abre uma tentativa nova e retorna seu token monotônico. */
  begin(): number
  succeed(requestId: number, value: T): void
  fail(requestId: number, error: unknown): void
}

/** Controlador síncrono e puro, sem React nem dependência de fetch. */
export function createReadController<T>(
  now: () => Date = () => new Date(),
): ReadController<T> {
  let state: ReadState<T> = initialReadState
  let latestRequestId = 0
  let activeRequestId: number | null = null

  return {
    getState: () => state,
    begin: () => {
      const requestId = ++latestRequestId
      activeRequestId = requestId
      state = reduceReadState(state, { type: 'started', requestId, latestRequestId })
      return requestId
    },
    succeed: (requestId, value) => {
      if (activeRequestId !== requestId) return
      activeRequestId = null
      state = reduceReadState(state, {
        type: 'succeeded',
        requestId,
        latestRequestId,
        value,
        updatedAt: now().toISOString(),
      })
    },
    fail: (requestId, error) => {
      if (activeRequestId !== requestId) return
      activeRequestId = null
      const failure: ReadFailure = asReadFailure(error)
      state = reduceReadState(state, { type: 'failed', requestId, latestRequestId, error: failure })
    },
  }
}
