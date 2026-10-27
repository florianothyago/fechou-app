// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '../../http/http-error'
import { useCommandController } from '../use-command-controller'
import { CommandIntentStore, type CommandScope, type StoragePort } from '../command-intent'

let scope: CommandScope
const payload = { profissionalId: 'prof-1', valor: 1250 }
const baseOptions = () => ({ scope, lane: 'repasse:prof-1', allowedFields: ['profissionalId', 'valor'] })

class FailingStorage implements StoragePort {
  getItem(): string | null { throw new Error('storage read denied') }
  setItem(): void { throw new Error('storage write denied') }
  removeItem(): void { throw new Error('storage remove denied') }
  key(): string | null { return null }
  get length(): number { return 0 }
}

class FailingWriteStorage extends FailingStorage {
  getItem(): string | null { return null }
}

beforeEach(() => {
  sessionStorage.clear()
  scope = { salonId: 'salon-1', userId: `user-${crypto.randomUUID()}` }
})

describe('useCommandController', () => {
  it('preserva snapshot e key quando a resposta se perde e no retry', async () => {
    const send = vi.fn()
      .mockRejectedValueOnce(new HttpError('network'))
      .mockResolvedValueOnce({ id: 'receipt-1' })
    const { result, unmount } = renderHook(() => useCommandController({ ...baseOptions(), send }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))

    await act(async () => { await result.current.execute(payload) })
    expect(result.current.status).toBe('uncertain')
    const key = result.current.intent?.key
    expect(key).toBeTruthy()
    unmount()

    const reloaded = renderHook(() => useCommandController({ ...baseOptions(), send }))
    await waitFor(() => expect(reloaded.result.current.status).toBe('uncertain'))
    expect(reloaded.result.current.intent).toMatchObject({ key, payload, state: 'uncertain' })
    await act(async () => { await reloaded.result.current.retry() })
    expect(send.mock.calls[1]?.[1]).toBe(key)
    expect(send.mock.calls[1]?.[0]).toEqual(payload)
    expect(reloaded.result.current.status).toBe('confirmed')
    reloaded.unmount()
  })

  it('permite nova operação após remount de confirmação e rejeição com chaves novas', async () => {
    const sendConfirmed = vi.fn().mockResolvedValueOnce({ id: 'receipt-old' }).mockResolvedValueOnce({ id: 'receipt-new' })
    const firstConfirmed = renderHook(() => useCommandController({ ...baseOptions(), send: sendConfirmed }))
    await waitFor(() => expect(firstConfirmed.result.current.hydrated).toBe(true))
    await act(async () => { await firstConfirmed.result.current.execute(payload) })
    const confirmedKey = firstConfirmed.result.current.intent?.key
    expect(firstConfirmed.result.current.status).toBe('confirmed')
    firstConfirmed.unmount()

    const remountedConfirmed = renderHook(() => useCommandController({ ...baseOptions(), send: sendConfirmed }))
    await waitFor(() => expect(remountedConfirmed.result.current.hydrated).toBe(true))
    expect(remountedConfirmed.result.current.status).toBe('idle')
    expect(remountedConfirmed.result.current.receipt).toBeNull()
    await act(async () => { await remountedConfirmed.result.current.execute({ ...payload, valor: 1300 }) })
    expect(sendConfirmed).toHaveBeenCalledTimes(2)
    expect(remountedConfirmed.result.current.status).toBe('confirmed')
    expect(remountedConfirmed.result.current.intent?.key).not.toBe(confirmedKey)
    remountedConfirmed.unmount()

    const rejectedLane = 'repasse:rejected-remount'
    const sendRejected = vi.fn().mockRejectedValueOnce(new HttpError('validation')).mockResolvedValueOnce({ id: 'corrected-receipt' })
    const firstRejected = renderHook(() => useCommandController({ ...baseOptions(), lane: rejectedLane, send: sendRejected }))
    await waitFor(() => expect(firstRejected.result.current.hydrated).toBe(true))
    await act(async () => { await firstRejected.result.current.execute(payload) })
    const rejectedKey = firstRejected.result.current.intent?.key
    expect(firstRejected.result.current.status).toBe('rejected')
    firstRejected.unmount()

    const remountedRejected = renderHook(() => useCommandController({ ...baseOptions(), lane: rejectedLane, send: sendRejected }))
    await waitFor(() => expect(remountedRejected.result.current.hydrated).toBe(true))
    expect(remountedRejected.result.current.status).toBe('idle')
    await act(async () => { await remountedRejected.result.current.execute({ ...payload, valor: 1400 }) })
    expect(sendRejected).toHaveBeenCalledTimes(2)
    expect(remountedRejected.result.current.status).toBe('confirmed')
    expect(remountedRejected.result.current.intent?.key).not.toBe(rejectedKey)
    remountedRejected.unmount()
  })

  it('mantém confirmado e recibo quando o refresh auxiliar falha', async () => {
    const receipt = { id: 'receipt-2' }
    const send = vi.fn().mockResolvedValue(receipt)
    const onConfirmed = vi.fn().mockRejectedValue(new Error('refresh failed'))
    const { result } = renderHook(() => useCommandController({ ...baseOptions(), send, onConfirmed }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(result.current.status).toBe('confirmed')
    expect(result.current.receipt).toBe(receipt)
    expect(result.current.refreshError?.message).toBe('refresh failed')
  })

  it('descarta o escopo exato em 401/403 e não revela o payload', async () => {
    const send = vi.fn().mockRejectedValue(new HttpError('forbidden', 403))
    const { result, rerender } = renderHook(({ currentScope }) => useCommandController({ ...baseOptions(), scope: currentScope, send }), { initialProps: { currentScope: scope as CommandScope | null } })
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(result.current.intent).toBeNull()
    expect(result.current.error).toBeInstanceOf(HttpError)
    rerender({ currentScope: { salonId: 'salon-2', userId: 'user-2' } })
    expect(result.current.intent).toBeNull()
  })

  it('não publica recibo nem roda refresh atrasado após troca de escopo', async () => {
    let resolveSend!: (receipt: { id: string }) => void
    const send = vi.fn(() => new Promise<{ id: string }>(resolve => { resolveSend = resolve }))
    const onConfirmed = vi.fn()
    const { result, rerender } = renderHook(({ currentScope }) => useCommandController({ ...baseOptions(), scope: currentScope, send, onConfirmed }), { initialProps: { currentScope: scope as CommandScope | null } })
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    let sending!: Promise<void>
    act(() => { sending = result.current.execute(payload) })
    rerender({ currentScope: { salonId: 'salon-2', userId: 'user-2' } })
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { resolveSend({ id: 'private-receipt' }); await sending })
    expect(result.current.receipt).toBeNull()
    expect(onConfirmed).not.toHaveBeenCalled()
  })

  it('não roda refresh se a requisição resolve depois do unmount', async () => {
    let resolveSend!: (receipt: { id: string }) => void
    const send = vi.fn(() => new Promise<{ id: string }>(resolve => { resolveSend = resolve }))
    const onConfirmed = vi.fn()
    const mounted = renderHook(() => useCommandController({ ...baseOptions(), send, onConfirmed }))
    await waitFor(() => expect(mounted.result.current.hydrated).toBe(true))
    let sending!: Promise<void>
    act(() => { sending = mounted.result.current.execute(payload) })
    mounted.unmount()
    await act(async () => { resolveSend({ id: 'after-unmount' }); await sending })
    expect(onConfirmed).not.toHaveBeenCalled()
  })

  it.each(['validation', 'conflict'] as const)('classifica %s como rejeição definitiva', async kind => {
    const send = vi.fn().mockRejectedValue(new HttpError(kind))
    const { result } = renderHook(() => useCommandController({ ...baseOptions(), send }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(result.current.status).toBe('rejected')
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('mantém resposta inválida e erro HTTP sem semântica conhecida como resultado incerto', async () => {
    for (const failure of [new HttpError('invalid-response', 200), new HttpError('http', 408)]) {
      const send = vi.fn().mockRejectedValue(failure)
      const hook = renderHook(() => useCommandController({ ...baseOptions(), lane: `response:${failure.kind}`, send }))
      await waitFor(() => expect(hook.result.current.hydrated).toBe(true))
      await act(async () => { await hook.result.current.execute(payload) })
      expect(hook.result.current.status).toBe('uncertain')
      hook.unmount()
    }
  })

  it('não envia se sessionStorage não permite gravar a intenção', async () => {
    const store = new CommandIntentStore(new FailingWriteStorage())
    const send = vi.fn().mockResolvedValue({ id: 'never-sent' })
    const { result } = renderHook(() => useCommandController({ ...baseOptions(), store, send }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(send).not.toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
  })

  it('não envia quando leitura de sessionStorage falha', async () => {
    const store = new CommandIntentStore(new FailingStorage())
    const send = vi.fn().mockResolvedValue({ id: 'never-sent' })
    const { result } = renderHook(() => useCommandController({ ...baseOptions(), store, send }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    expect(result.current.error).toBeInstanceOf(Error)
    await act(async () => { await result.current.execute(payload) })
    expect(send).not.toHaveBeenCalled()
  })

  it('aguarda identidade antes de hidratar e libera ao receber scope validado', async () => {
    const send = vi.fn().mockResolvedValue({ id: 'receipt-3' })
    const { result, rerender } = renderHook(({ currentScope }) => useCommandController({ ...baseOptions(), scope: currentScope, send }), { initialProps: { currentScope: null as CommandScope | null } })
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(send).not.toHaveBeenCalled()
    rerender({ currentScope: scope })
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    await act(async () => { await result.current.execute(payload) })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('ignora duplo clique síncrono e não limpa intenção incerta', async () => {
    let finish!: (receipt: { id: string }) => void
    const send = vi.fn()
      .mockRejectedValueOnce(new HttpError('network'))
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    const { result } = renderHook(() => useCommandController({ ...baseOptions(), send }))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    let first!: Promise<void>
    act(() => {
      first = result.current.execute(payload)
      void result.current.execute(payload)
    })
    await act(async () => { await first })
    expect(send).toHaveBeenCalledTimes(1)
    expect(result.current.status).toBe('uncertain')
    act(() => { result.current.clear() })
    expect(result.current.status).toBe('uncertain')
    let retry!: Promise<void>
    act(() => { retry = result.current.retry() })
    expect(send).toHaveBeenCalledTimes(2)
    finish({ id: 'receipt-4' })
    await act(async () => { await retry })
    expect(result.current.status).toBe('confirmed')
  })

  it('clear da lane confirmada preserva outra lane incerta no storage e memória', async () => {
    const laneB = 'repasse:prof-2'
    const sendA = vi.fn().mockResolvedValue({ id: 'receipt-A' })
    const sendB = vi.fn().mockRejectedValue(new HttpError('network'))
    const a = renderHook(() => useCommandController({ ...baseOptions(), send: sendA }))
    const b = renderHook(() => useCommandController({ ...baseOptions(), lane: laneB, send: sendB }))
    await waitFor(() => { expect(a.result.current.hydrated).toBe(true); expect(b.result.current.hydrated).toBe(true) })
    await act(async () => { await a.result.current.execute(payload) })
    await act(async () => { await b.result.current.execute({ profissionalId: 'prof-2', valor: 500 }) })
    const intentB = b.result.current.intent
    const storageKeyB = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)).find(key => key?.includes(encodeURIComponent(laneB)))
    expect(storageKeyB).toBeTruthy()
    act(() => { a.result.current.clear() })
    expect(a.result.current.intent).toBeNull()
    expect(b.result.current.intent).toMatchObject({ key: intentB?.key, state: 'uncertain' })
    expect(sessionStorage.getItem(storageKeyB!)).toContain(intentB?.key)
    b.unmount()
    const recovered = renderHook(() => useCommandController({ ...baseOptions(), lane: laneB, send: sendB }))
    await waitFor(() => expect(recovered.result.current.status).toBe('uncertain'))
    expect(recovered.result.current.intent?.key).toBe(intentB?.key)
  })
})
