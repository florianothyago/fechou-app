import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '@/features/shared/http/request-json'

const mocks = vi.hoisted(() => ({
  requestJson: vi.fn(),
  clearSessionCommands: vi.fn(),
}))

vi.mock('@/features/shared/http/request-json', async () => {
  const actual = await vi.importActual<typeof import('@/features/shared/http/request-json')>('@/features/shared/http/request-json')
  return { ...actual, requestJson: mocks.requestJson }
})
vi.mock('@/features/shared/commands/session-command-storage', () => ({ clearSessionCommands: mocks.clearSessionCommands }))

import { useSession } from '@/hooks/useSession'

function payload({ id = 'user-server-id', salonId = 'salon-server-id', slug = 'pretty-slug' } = {}) {
  return {
    id,
    salonId,
    papel: 'gestor',
    profissionalId: null,
    nome: 'Gestora',
    email: 'gestora@example.test',
    salao: { nome: 'Salao', slug },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

describe('useSession identity scope', () => {
  beforeEach(() => {
    mocks.requestJson.mockReset()
    mocks.clearSessionCommands.mockReset()
  })

  it('derives scope from server user and salon IDs, never the salon slug', async () => {
    mocks.requestJson.mockImplementation(async (_path: string, decode: (value: unknown) => unknown) => decode(payload()))
    const { result } = renderHook(() => useSession())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.scope).toEqual({ salonId: 'salon-server-id', userId: 'user-server-id' })
    expect(result.current.scope).not.toHaveProperty('userId', 'pretty-slug')
    expect(result.current.user?.slug).toBe('pretty-slug')
  })

  it.each([
    ['missing server user id', { ...payload(), id: undefined }],
    ['missing server salon id', { ...payload(), salonId: undefined }],
    ['malformed identity', { ...payload(), id: '  ' }],
  ])('does not expose scope for %s', async (_label, response) => {
    mocks.requestJson.mockImplementation(async (_path: string, decode: (value: unknown) => unknown) => decode(response))
    const { result } = renderHook(() => useSession())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.scope).toBeNull()
    expect(result.current.user).toBeNull()
    expect(result.current.error?.kind).toBe('invalid-response')
  })

  it.each([
    ['401', 'unauthenticated'],
    ['403', 'forbidden'],
  ] as const)('does not expose scope after %s', async (_status, kind) => {
    mocks.requestJson.mockRejectedValue(new HttpError(kind))
    const { result } = renderHook(() => useSession())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.scope).toBeNull()
    expect(result.current.user).toBeNull()
  })

  it('ignores an older response after reload resolves with the latest identity', async () => {
    const older = deferred<unknown>()
    const latest = deferred<unknown>()
    mocks.requestJson
      .mockImplementationOnce(async (_path: string, decode: (value: unknown) => unknown) => older.promise.then(decode))
      .mockImplementationOnce(async (_path: string, decode: (value: unknown) => unknown) => latest.promise.then(decode))
    const { result } = renderHook(() => useSession())
    await waitFor(() => expect(mocks.requestJson).toHaveBeenCalledTimes(1))

    let reload!: Promise<void>
    await act(async () => { reload = result.current.reload() })
    await waitFor(() => expect(mocks.requestJson).toHaveBeenCalledTimes(2))
    await act(async () => { latest.resolve(payload({ id: 'latest-user', salonId: 'latest-salon' })); await reload })
    expect(result.current.scope).toEqual({ salonId: 'latest-salon', userId: 'latest-user' })

    await act(async () => { older.resolve(payload({ id: 'older-user', salonId: 'older-salon' })) })
    expect(result.current.scope).toEqual({ salonId: 'latest-salon', userId: 'latest-user' })
  })

  it('clears only the previous account scope after a successful identity change', async () => {
    mocks.requestJson
      .mockImplementationOnce(async (_path: string, decode: (value: unknown) => unknown) => decode(payload({ id: 'first-user', salonId: 'first-salon' })))
      .mockImplementationOnce(async (_path: string, decode: (value: unknown) => unknown) => decode(payload({ id: 'second-user', salonId: 'second-salon' })))
    const { result } = renderHook(() => useSession())
    await waitFor(() => expect(result.current.scope).toEqual({ salonId: 'first-salon', userId: 'first-user' }))

    await act(async () => { await result.current.reload() })
    expect(mocks.clearSessionCommands).toHaveBeenCalledTimes(1)
    expect(mocks.clearSessionCommands).toHaveBeenCalledWith({ salonId: 'first-salon', userId: 'first-user' })
    expect(result.current.scope).toEqual({ salonId: 'second-salon', userId: 'second-user' })
  })
})
