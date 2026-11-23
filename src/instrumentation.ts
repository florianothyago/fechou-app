import type { Instrumentation } from 'next'

/**
 * Erros do servidor que escapam dos route handlers (renderização, server actions,
 * rotas sem try/catch). Os que passam por `errorToHttpResponse` já são capturados lá.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { capturarErroServidor, caminhoSemQuery } = await import('./shared/observability/posthog-server')
  capturarErroServidor(error, {
    origem: 'onRequestError',
    caminho: caminhoSemQuery(request.path),
    metodo: request.method,
    rota: context.routePath,
    tipo_rota: context.routeType,
  })
}
