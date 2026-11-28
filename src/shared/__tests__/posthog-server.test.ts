import { Prisma } from '@prisma/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

  it('erro inesperado na área logada vira 500 e é capturado com frames e sem mensagem ou dados anexos', async () => {
    const original = Object.assign(new TypeError('Cliente fictícia\n    at valorPrivado (/privado.ts:1:2)'), {
      telefone: '999999999',
    })
    original.stack = `${original.toString()}\n    at salvar (/app/agenda.ts:42:8)\n    at async marcar (/app/reserva.ts:14:2)`
    const resposta = errorToHttpResponse(original)
    expect(resposta.status).toBe(500)
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    const [erro] = captureException.mock.calls[0]
    expect(erro.name).toBe('TypeError')
    expect(erro.message).toBe('')
    expect(erro.stack).toBe('TypeError\n    at salvar (/app/agenda.ts:42:8)\n    at async marcar (/app/reserva.ts:14:2)')
    expect(erro.telefone).toBeUndefined()
  })

  it('envia nome, código e frames de erros do Prisma e mantém o mesmo HTTP', async () => {
    const erro = new Prisma.PrismaClientKnownRequestError('Nome fictício', {
      code: 'P2025', clientVersion: '6', meta: { telefone: '999999999' },
    })
    erro.stack = `${erro.toString()}\n    at gravar (/app/db.ts:7:3)`
    expect(errorToHttpResponse(erro).status).toBe(500)
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    const [capturado, { properties }] = captureException.mock.calls[0]
    expect(capturado.name).toBe('PrismaClientKnownRequestError')
    expect(capturado.message).toBe('')
    expect(capturado.stack).toBe('PrismaClientKnownRequestError\n    at gravar (/app/db.ts:7:3)')
    expect(capturado.meta).toBeUndefined()
    expect(properties.code).toBe('P2025')
  })

  it('erro mapeado sem sessão de equipe vira 500 e fica fora do PostHog', async () => {
    headers.mockResolvedValue(new Headers())
    expect(errorToHttpResponse(new Error('telefone da cliente')).status).toBe(500)
    await Promise.resolve()
    expect(captureException).not.toHaveBeenCalled()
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
