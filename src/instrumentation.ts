import type { Instrumentation } from 'next'
import { requiredAccess } from './lib/authz'

/** Erros autenticados que não passaram pelo mapeador HTTP. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const [caminho] = request.path.split('?', 1)
  const acesso = requiredAccess(caminho, request.method)
  if (acesso === 'public' || acesso === 'deny') return

  const { capturarErroServidor, dadosSegurosDoErro } = await import('./shared/observability/posthog-server')
  await capturarErroServidor(dadosSegurosDoErro(error), {
    origem: 'onRequestError',
    metodo: request.method,
    rota: context.routePath,
    tipo_rota: context.routeType,
  })
}
