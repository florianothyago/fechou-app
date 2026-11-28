import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onRequestError } from '@/instrumentation'
import { __reiniciarClientePostHog } from '../observability/posthog-server'

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }))
vi.mock('posthog-node', () => ({ PostHog: class { captureException = captureException } }))

const contexto = {
  routerKind: 'App Router', routePath: '/api/clientes/[id]', routeType: 'route', revalidateReason: undefined,
} as const
const sessao = {
  'x-user-id': 'equipe', 'x-user-role': 'gestor', 'x-salon-id': 'salao', 'x-session-version': '0',
}

describe('onRequestError fora do contexto de headers() do Next', () => {
  beforeEach(() => {
    captureException.mockClear()
    __reiniciarClientePostHog()
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', 'phc_teste')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://example.test')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('captura erro não tratado de API com a sessão do proxy no próprio request', async () => {
    await onRequestError(new Error('valor privado'), {
      path: '/api/clientes/id-ficticio?telefone=ficticio', method: 'GET', headers: sessao,
    }, contexto)
    expect(captureException).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
      properties: { lado: 'servidor', origem: 'onRequestError', metodo: 'GET', rota: '/api/clientes/[id]', tipo_rota: 'route' },
    })
  })

  it('descarta erros públicos ou sem sessão válida', async () => {
    for (const request of [
      { path: '/api/agendar/salao', method: 'POST', headers: sessao },
      { path: '/api/clientes/id', method: 'GET', headers: { cookie: 'fechou-session=ficticia' } },
    ]) {
      await onRequestError(new Error('valor privado'), request, contexto)
    }
    expect(captureException).not.toHaveBeenCalled()
  })
})
