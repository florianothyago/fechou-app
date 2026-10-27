import { describe, expect, it, vi } from 'vitest'
import { HttpError } from '../../http/http-error'
import { createReadController } from '../read-controller'
import { reduceReadState } from '../read-state'

describe('read controller', () => {
  const fixedNow = () => new Date('2026-10-27T12:00:00.000Z')

  it('expõe idle e loading, depois aceita zero como valor confirmado', () => {
    const controller = createReadController<number>(fixedNow)
    expect(controller.getState()).toEqual({ status: 'idle' })

    const requestId = controller.begin()
    expect(controller.getState()).toEqual({ status: 'loading' })
    controller.succeed(requestId, 0)
    expect(controller.getState()).toEqual({
      status: 'ready', value: 0, updatedAt: '2026-10-27T12:00:00.000Z',
    })
  })

  it('mantém a leitura anterior como stale após falha e limpa o erro em retry válido', () => {
    const controller = createReadController<number>(fixedNow)
    const first = controller.begin()
    controller.succeed(first, 12)

    const refresh = controller.begin()
    expect(controller.getState()).toMatchObject({ status: 'refreshing', value: 12 })
    controller.fail(refresh, new HttpError('network'))
    expect(controller.getState()).toMatchObject({
      status: 'stale', value: 12, error: { kind: 'network' }, updatedAt: '2026-10-27T12:00:00.000Z',
    })

    const retry = controller.begin()
    expect(controller.getState()).toMatchObject({ status: 'refreshing', value: 12 })
    controller.succeed(retry, 0)
    expect(controller.getState()).toEqual({
      status: 'ready', value: 0, updatedAt: '2026-10-27T12:00:00.000Z',
    })
  })

  it('não transforma falha inicial em zero ou lista vazia', () => {
    const controller = createReadController<number[]>(fixedNow)
    const requestId = controller.begin()
    controller.fail(requestId, new HttpError('aborted'))
    expect(controller.getState()).toMatchObject({ status: 'error', error: { kind: 'aborted' } })
  })

  it('ignora sucesso e rejeição de requisição antiga quando chegam fora de ordem', () => {
    const controller = createReadController<string>(fixedNow)
    const older = controller.begin()
    const newer = controller.begin()
    controller.succeed(newer, 'filtro atual')
    const accepted = controller.getState()

    controller.succeed(older, 'filtro anterior')
    expect(controller.getState()).toBe(accepted)
    controller.fail(older, new Error('falha atrasada'))
    expect(controller.getState()).toBe(accepted)
  })

  it('ignora token zero e qualquer token ainda não emitido', () => {
    const now = () => new Date('2026-10-27T12:00:00.000Z')
    const controller = createReadController<number>(now)
    controller.succeed(0, 99)
    controller.fail(0, new Error('sem requisição'))
    controller.succeed(1, 99)
    controller.fail(2, new Error('token futuro'))
    expect(controller.getState()).toEqual({ status: 'idle' })
  })

  it('ignora token obsoleto antes de obter timestamp e evento duplicado após conclusão', () => {
    const now = vi.fn(() => new Date('2026-10-27T12:00:00.000Z'))
    const controller = createReadController<number>(now)
    const oldRequest = controller.begin()
    const currentRequest = controller.begin()
    controller.succeed(currentRequest, 5)
    const stateAfterSuccess = controller.getState()
    expect(now).toHaveBeenCalledTimes(1)

    controller.succeed(oldRequest, 9)
    controller.fail(currentRequest, new Error('evento repetido'))
    expect(now).toHaveBeenCalledTimes(1)
    expect(controller.getState()).toBe(stateAfterSuccess)
  })

  it('reducer ignora action com token diferente do token mais novo', () => {
    const state = { status: 'ready' as const, value: 3, updatedAt: 'then' }
    expect(reduceReadState(state, {
      type: 'succeeded', requestId: 1, latestRequestId: 2, value: 9, updatedAt: 'now',
    })).toBe(state)
  })
})
