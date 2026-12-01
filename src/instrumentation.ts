import type { Instrumentation } from 'next'
import { requiredAccess } from './lib/authz'

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const [{ desconectarBanco }, { registrarEncerramentoServidor }] = await Promise.all([
      import('./lib/db'),
      import('./shared/runtime/shutdown'),
    ])
    registrarEncerramentoServidor(desconectarBanco)
  }
}

/** Erros autenticados que não passaram pelo mapeador HTTP. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || context.routeType === 'proxy') return

  const [caminho] = request.path.split('?', 1)
  const acesso = requiredAccess(caminho, request.method)
  if (acesso === 'public' || acesso === 'deny') return

  const { lerSessaoDosHeaders } = await import('./shared/observability/sessao-equipe')
  const sessao = lerSessaoDosHeaders({
    get(nome) {
      const valor = request.headers[nome]
      return typeof valor === 'string' ? valor : null
    },
  })
  if (!sessao) return

  const { capturarErroServidor, dadosSegurosDoErro } = await import('./shared/observability/posthog-server')
  await capturarErroServidor(dadosSegurosDoErro(error), {
    origem: 'onRequestError',
    metodo: request.method,
    rota: context.routePath,
    tipo_rota: context.routeType,
  }, sessao)
}
