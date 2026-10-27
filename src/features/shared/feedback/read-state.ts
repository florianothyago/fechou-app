import { HttpError } from '../http/http-error'

export type ReadFailure = HttpError | Error

export type ReadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; value: T; updatedAt: string }
  | { status: 'refreshing'; value: T; updatedAt: string }
  | { status: 'stale'; value: T; error: ReadFailure; updatedAt: string }
  | { status: 'error'; error: ReadFailure }

export type ReadAction<T> =
  | { type: 'started'; requestId: number; latestRequestId: number }
  | { type: 'succeeded'; requestId: number; latestRequestId: number; value: T; updatedAt: string }
  | { type: 'failed'; requestId: number; latestRequestId: number; error: ReadFailure }

export const initialReadState: ReadState<never> = { status: 'idle' }

/** Reducer puro: eventos de qualquer requisição que não seja a mais nova são ignorados. */
export function reduceReadState<T>(state: ReadState<T>, action: ReadAction<T>): ReadState<T> {
  if (action.requestId !== action.latestRequestId) return state

  if (action.type === 'started') {
    if (hasValue(state)) {
      return { status: 'refreshing', value: state.value, updatedAt: state.updatedAt }
    }
    return { status: 'loading' }
  }

  if (action.type === 'succeeded') {
    return { status: 'ready', value: action.value, updatedAt: action.updatedAt }
  }

  if (hasValue(state)) {
    return { status: 'stale', value: state.value, updatedAt: state.updatedAt, error: action.error }
  }
  return { status: 'error', error: action.error }
}

export function asReadFailure(error: unknown): ReadFailure {
  if (error instanceof HttpError) return error
  if (error instanceof Error) return error
  return new Error('A leitura falhou por um motivo desconhecido.')
}

function hasValue<T>(state: ReadState<T>): state is Extract<ReadState<T>, { value: T }> {
  return state.status === 'ready' || state.status === 'refreshing' || state.status === 'stale'
}
