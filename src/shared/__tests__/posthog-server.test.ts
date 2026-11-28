import { Prisma } from '@prisma/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onRequestError } from '@/instrumentation'
import { NotFoundError } from '../errors/domain-errors'
import { errorToHttpResponse } from '../http/error-mapper'
import { __reiniciarClientePostHog, capturarErroServidor } from '../observability/posthog-server'

const { captureException, headers } = vi.hoisted(() => ({ captureException: vi.fn(), headers: vi.fn() }))
vi.mock('posthog-node', () => ({
  PostHog: vi.fn().mockImplementation(function () {
    return { captureException }
  }),
}))
vi.mock('next/headers', () => ({ headers }))

const headersDaEquipe = new Headers({
  'x-user-id': 'equipe',
  'x-user-role': 'gestor',
  'x-salon-id': 'salao',
  'x-session-version': '1',
})
const contexto = { routerKind: 'App Router', routePath: '/[slug]/agendar', routeType: 'render', revalidateReason: undefined } as const

describe('captura de erros do servidor no PostHog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    captureException.mockReset()
    headers.mockResolvedValue(headersDaEquipe)
    __reiniciarClientePostHog()
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', 'phc_teste')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://us.i.posthog.com')
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    __reiniciarClientePostHog()
  })

  it('erro inesperado na área logada vira 500 e é capturado sem mensagem, stack ou dados anexos', async () => {
    const resposta = errorToHttpResponse(Object.assign(new TypeError('Cliente fictícia'), { telefone: '999999999' }))
    expect(resposta.status).toBe(500)
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    const [erro] = captureException.mock.calls[0]
    expect(erro.name).toBe('TypeError')
    expect(erro.message).toBe('')
    expect(erro.stack).toBeUndefined()
    expect(erro.telefone).toBeUndefined()
  })

  it('só envia nome e código de erros do Prisma e mantém o mesmo HTTP', async () => {
    const erro = new Prisma.PrismaClientKnownRequestError('Nome fictício', {
      code: 'P2025', clientVersion: '6', meta: { telefone: '999999999' },
    })
    expect(errorToHttpResponse(erro).status).toBe(500)
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    const [capturado, { properties }] = captureException.mock.calls[0]
    expect(capturado.name).toBe('PrismaClientKnownRequestError')
    expect(capturado.message).toBe('')
    expect(capturado.stack).toBeUndefined()
    expect(capturado.meta).toBeUndefined()
    expect(properties.code).toBe('P2025')
  })

  it('erro mapeado sem sessão de equipe vira 500 e fica fora do PostHog', async () => {
    headers.mockResolvedValue(new Headers())
    expect(errorToHttpResponse(new Error('telefone da cliente')).status).toBe(500)
    await Promise.resolve()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('erro não tratado em página ou API pública fica fora mesmo com cookie ou headers recebidos', async () => {
    const headersRecebidos = { ...Object.fromEntries(headersDaEquipe), cookie: 'fechou-session=ficticia' }
    const erro = new Error('nome da cliente')
    for (const [path, method] of [
      ['/salao/agendar?telefone=ficticio', 'GET'],
      ['/salao/reagendar/token-ficticio', 'GET'],
      ['/salao/cliente', 'GET'],
      ['/api/marcar-de-novo/token-ficticio', 'GET'],
      ['/api/agendar/salao', 'POST'],
      ['/api/agenda/reagendar-publico', 'PUT'],
    ]) {
      await onRequestError(erro, { path, method, headers: headersRecebidos }, contexto)
    }
    expect(captureException).not.toHaveBeenCalled()
  })

  it('erro não tratado na área logada registra a rota, sem caminho concreto ou query', async () => {
    await onRequestError(new Error('telefone da cliente'), {
      path: '/api/clientes/id-ficticio?telefone=ficticio',
      method: 'GET',
      headers: {},
    }, { ...contexto, routePath: '/api/clientes/[id]', routeType: 'route' })
    expect(captureException).toHaveBeenCalledOnce()
    expect(captureException.mock.calls[0][1].properties).toEqual({
      lado: 'servidor', origem: 'onRequestError', metodo: 'GET',
      rota: '/api/clientes/[id]', tipo_rota: 'route',
    })
  })

  it('regra de negócio conhecida não é capturada como bug', () => {
    expect(errorToHttpResponse(new NotFoundError('Cliente não encontrado')).status).toBe(404)
    expect(headers).not.toHaveBeenCalled()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('sem configuração vira no-op', async () => {
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', '')
    await capturarErroServidor({ name: 'Error' })
    expect(captureException).not.toHaveBeenCalled()
  })

  it('falha do PostHog não derruba a requisição', async () => {
    captureException.mockImplementationOnce(() => { throw new Error('rede') })
    await capturarErroServidor({ name: 'Error' })
    expect(captureException).toHaveBeenCalledOnce()
  })
})
