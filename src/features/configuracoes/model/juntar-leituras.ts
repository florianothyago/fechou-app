import type { ReadState } from '@/features/shared/feedback/read-state'

type ComValor<T> = Extract<ReadState<T>, { value: T }>
const temValor = <T,>(e: ReadState<T>): e is ComValor<T> => 'value' in e

/**
 * Junta duas leituras numa só para uma tela que precisa das duas.
 * Erro em qualquer uma sem dado vira `error` (nunca vazio); com dado dos dois, vale o pior estado.
 */
export function juntarLeituras<A, B>(a: ReadState<A>, b: ReadState<B>): ReadState<readonly [A, B]> {
  if (a.status === 'error') return a
  if (b.status === 'error') return b
  if (!temValor(a) || !temValor(b)) return a.status === 'idle' && b.status === 'idle' ? { status: 'idle' } : { status: 'loading' }
  const value = [a.value, b.value] as const
  const updatedAt = a.updatedAt < b.updatedAt ? a.updatedAt : b.updatedAt
  if (a.status === 'stale') return { status: 'stale', value, updatedAt, error: a.error }
  if (b.status === 'stale') return { status: 'stale', value, updatedAt, error: b.error }
  if (a.status === 'refreshing' || b.status === 'refreshing') return { status: 'refreshing', value, updatedAt }
  return { status: 'ready', value, updatedAt }
}
