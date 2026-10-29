import type { UseQueryResult } from '@tanstack/react-query'
import { asReadFailure, type ReadState } from '../feedback/read-state'

/** Parte do resultado de `useQuery` que o adaptador lê (aceita também um objeto simples nos testes). */
export type QueryResultLike<T> = Pick<
  UseQueryResult<T, Error>,
  'status' | 'fetchStatus' | 'data' | 'error' | 'dataUpdatedAt' | 'isPlaceholderData'
>

/**
 * Converte o resultado do TanStack Query no `ReadState` das telas.
 *
 * - sem dado e consulta desligada/parada → `idle`
 * - sem dado, buscando → `loading`
 * - com dado, buscando (inclui dado do período anterior) → `refreshing`
 * - com dado, parado → `ready`
 * - com dado e a última busca falhou, parado → `stale` (dado antigo + erro)
 * - sem dado e falhou → `error`
 *
 * Regra de ouro: erro NUNCA vira lista vazia nem zero; ou há dado real, ou há `error`/`stale`.
 * `updatedAt` vem de `dataUpdatedAt`; para dado reaproveitado do período anterior
 * (`isPlaceholderData`) não há hora real, então vale o instante da leitura e o estado é sempre `refreshing`.
 */
export function toReadState<T>(result: QueryResultLike<T>, now: () => number = Date.now): ReadState<T> {
  const temDado = result.data !== undefined
  const buscando = result.fetchStatus === 'fetching'

  if (!temDado) {
    if (result.status === 'error') return { status: 'error', error: asReadFailure(result.error) }
    if (result.fetchStatus === 'idle') return { status: 'idle' }
    return { status: 'loading' }
  }

  const value = result.data as T

  if (result.isPlaceholderData) {
    return { status: 'refreshing', value, updatedAt: new Date(now()).toISOString() }
  }

  const updatedAt = new Date(result.dataUpdatedAt || now()).toISOString()

  if (buscando) return { status: 'refreshing', value, updatedAt }
  if (result.status === 'error') return { status: 'stale', value, updatedAt, error: asReadFailure(result.error) }
  return { status: 'ready', value, updatedAt }
}
