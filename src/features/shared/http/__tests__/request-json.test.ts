import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError, requestJson } from '../request-json'

const decodeNumber = (input: unknown): number => {
  if (typeof input !== 'number') throw new Error('invalid number')
  return input
}

afterEach(() => vi.unstubAllGlobals())

describe('requestJson', () => {
  it.each([
    [401, 'unauthenticated'],
    [403, 'forbidden'],
    [400, 'validation'],
    [422, 'validation'],
    [409, 'conflict'],
    [429, 'rate-limited'],
    [404, 'not-found'],
    [503, 'server'],
  ] as const)('classifica HTTP %i como %s sem guardar corpo', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('sensitive body', { status })))

    const error = await requestJson('/private', decodeNumber).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({ kind, status })
    expect((error as Error).message).not.toContain('sensitive body')
  })

  it('valida JSON e schema antes de retornar um 2xx como sucesso', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{broken', { status: 200 })))
    await expect(requestJson('/read', decodeNumber)).rejects.toMatchObject({ kind: 'invalid-response' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ value: 5 }, { status: 200 })))
    await expect(requestJson('/read', decodeNumber)).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('retorna zero quando zero é validado como dado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(0)))
    await expect(requestJson('/read', decodeNumber)).resolves.toBe(0)
  })

  it('distingue falha de rede e cancelamento', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await expect(requestJson('/read', decodeNumber)).rejects.toMatchObject({ kind: 'network' })

    const abortError = new Error('aborted')
    abortError.name = 'AbortError'
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortError))
    await expect(requestJson('/read', decodeNumber)).rejects.toMatchObject({ kind: 'aborted' })
  })

  it('encaminha o signal e mantém headers adicionais', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockResolvedValue(Response.json(7))
    vi.stubGlobal('fetch', fetchMock)

    await expect(requestJson('/read', decodeNumber, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'X-Request': 'test' },
    })).resolves.toBe(7)

    expect(fetchMock).toHaveBeenCalledWith('/read', expect.objectContaining({
      method: 'POST', signal: controller.signal,
    }))
    const sentHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(sentHeaders.get('accept')).toBe('application/json')
    expect(sentHeaders.get('x-request')).toBe('test')
  })

  it.each([
    new Headers([['Authorization', 'Bearer test'], ['Idempotency-Key', 'request-key'], ['Content-Type', 'application/json']]),
    [['Authorization', 'Bearer test'], ['Idempotency-Key', 'request-key'], ['Content-Type', 'application/json']] as [string, string][],
  ])('preserva HeadersInit não-objeto e adiciona Accept sem remover credenciais', async (headers) => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(8))
    vi.stubGlobal('fetch', fetchMock)

    await expect(requestJson('/read', decodeNumber, { headers })).resolves.toBe(8)

    const sentHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(sentHeaders.get('authorization')).toBe('Bearer test')
    expect(sentHeaders.get('idempotency-key')).toBe('request-key')
    expect(sentHeaders.get('content-type')).toBe('application/json')
    expect(sentHeaders.get('accept')).toBe('application/json')
  })

  it('preserva Accept explicitamente definido pelo chamador', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(8))
    vi.stubGlobal('fetch', fetchMock)

    await requestJson('/read', decodeNumber, { headers: [['Accept', 'application/problem+json']] })

    const sentHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(sentHeaders.get('accept')).toBe('application/problem+json')
  })

  it('classifica abort durante leitura do corpo como aborted', async () => {
    const abortError = new Error('cancelled while reading')
    abortError.name = 'AbortError'
    const response = Response.json(4)
    vi.spyOn(response, 'json').mockRejectedValue(abortError)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))

    await expect(requestJson('/read', decodeNumber)).rejects.toMatchObject({ kind: 'aborted' })
  })
})
