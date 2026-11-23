import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const captureException = vi.fn()
vi.mock('posthog-node', () => ({
  PostHog: vi.fn().mockImplementation(function () {
    return { captureException }
  }),
}))

import { errorToHttpResponse } from '../http/error-mapper'
import { NotFoundError } from '../errors/domain-errors'
import { __reiniciarClientePostHog, caminhoSemQuery, capturarErroServidor } from '../observability/posthog-server'

describe('captura de erros do servidor no PostHog', () => {
  beforeEach(() => {
    captureException.mockClear()
    __reiniciarClientePostHog()
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', 'phc_teste')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://us.i.posthog.com')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    __reiniciarClientePostHog()
  })

  it('erro inesperado vira 500 e é capturado', async () => {
    const erro = new Error('quebrou')
    const resposta = errorToHttpResponse(erro)
    expect(resposta.status).toBe(500)
    expect(captureException).toHaveBeenCalledOnce()
    expect(captureException.mock.calls[0][0]).toBe(erro)
  })

  it('regra de negócio conhecida não é capturada como bug', () => {
    const resposta = errorToHttpResponse(new NotFoundError('Cliente não encontrado'))
    expect(resposta.status).toBe(404)
    expect(captureException).not.toHaveBeenCalled()
  })

  it('sem configuração vira no-op', () => {
    vi.unstubAllEnvs()
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', '')
    __reiniciarClientePostHog()
    capturarErroServidor(new Error('x'))
    expect(captureException).not.toHaveBeenCalled()
  })

  it('falha do PostHog não derruba a requisição', () => {
    captureException.mockImplementationOnce(() => { throw new Error('rede') })
    expect(() => capturarErroServidor(new Error('x'))).not.toThrow()
  })

  it('remove a query string do caminho', () => {
    expect(caminhoSemQuery('/api/clientes?telefone=47999999999')).toBe('/api/clientes')
  })
})
