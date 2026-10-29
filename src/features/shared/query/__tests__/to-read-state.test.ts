import { describe, expect, it } from 'vitest'
import { HttpError } from '../../http/http-error'
import { toReadState, type QueryResultLike } from '../to-read-state'

const T0 = Date.UTC(2026, 9, 29, 12, 0, 0)
const ISO_T0 = new Date(T0).toISOString()
const now = () => T0 + 5_000

function resultado<T>(parcial: Partial<QueryResultLike<T>>): QueryResultLike<T> {
  return {
    status: 'pending',
    fetchStatus: 'fetching',
    data: undefined,
    error: null,
    dataUpdatedAt: 0,
    isPlaceholderData: false,
    ...parcial,
  }
}

describe('toReadState', () => {
  it('sem dado e buscando vira loading', () => {
    expect(toReadState(resultado<number[]>({}), now)).toEqual({ status: 'loading' })
  })

  it('consulta desligada (sem dado, parada) vira idle', () => {
    expect(toReadState(resultado<number[]>({ fetchStatus: 'idle' }), now)).toEqual({ status: 'idle' })
  })

  it('consulta pausada por falta de rede sem dado continua loading, não idle nem vazio', () => {
    expect(toReadState(resultado<number[]>({ fetchStatus: 'paused' }), now)).toEqual({ status: 'loading' })
  })

  it('com dado e parada vira ready com a hora real da busca', () => {
    const lido = toReadState(resultado({ status: 'success', fetchStatus: 'idle', data: [1, 2], dataUpdatedAt: T0 }), now)
    expect(lido).toEqual({ status: 'ready', value: [1, 2], updatedAt: ISO_T0 })
  })

  it('com dado e buscando vira refreshing e mantém o valor', () => {
    const lido = toReadState(resultado({ status: 'success', fetchStatus: 'fetching', data: [1], dataUpdatedAt: T0 }), now)
    expect(lido).toEqual({ status: 'refreshing', value: [1], updatedAt: ISO_T0 })
  })

  it('dado do período anterior (placeholder) é sempre refreshing, com a hora da leitura', () => {
    const lido = toReadState(
      resultado({ status: 'success', fetchStatus: 'fetching', data: [1], dataUpdatedAt: 0, isPlaceholderData: true }),
      now,
    )
    expect(lido).toEqual({ status: 'refreshing', value: [1], updatedAt: new Date(now()).toISOString() })
  })

  it('erro sem dado vira error e nunca lista vazia nem zero', () => {
    const erro = new HttpError('server', 500)
    const lido = toReadState(resultado<number[]>({ status: 'error', fetchStatus: 'idle', error: erro as unknown as Error }), now)
    expect(lido).toEqual({ status: 'error', error: erro })
    expect(lido).not.toHaveProperty('value')
  })

  it('erro com dado anterior vira stale (dado antigo + erro)', () => {
    const erro = new HttpError('network')
    const lido = toReadState(
      resultado({ status: 'error', fetchStatus: 'idle', data: [10], error: erro as unknown as Error, dataUpdatedAt: T0 }),
      now,
    )
    expect(lido).toEqual({ status: 'stale', value: [10], updatedAt: ISO_T0, error: erro })
  })

  it('erro com dado anterior, mas buscando de novo, volta a refreshing', () => {
    const lido = toReadState(
      resultado({ status: 'error', fetchStatus: 'fetching', data: [10], error: new Error('x'), dataUpdatedAt: T0 }),
      now,
    )
    expect(lido.status).toBe('refreshing')
  })

  it('valor zero ou lista vazia reais continuam ready (são dado, não erro)', () => {
    expect(toReadState(resultado({ status: 'success', fetchStatus: 'idle', data: 0, dataUpdatedAt: T0 }), now)).toMatchObject({
      status: 'ready',
      value: 0,
    })
    expect(toReadState(resultado({ status: 'success', fetchStatus: 'idle', data: [], dataUpdatedAt: T0 }), now)).toMatchObject({
      status: 'ready',
      value: [],
    })
  })

  it('erro que não é Error vira falha genérica segura', () => {
    const lido = toReadState(resultado<number>({ status: 'error', fetchStatus: 'idle', error: 'boom' as unknown as Error }), now)
    expect(lido.status).toBe('error')
    if (lido.status === 'error') expect(lido.error).toBeInstanceOf(Error)
  })
})
