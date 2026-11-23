import { PostHog } from 'posthog-node'

/**
 * Captura de erros do servidor no PostHog Error Tracking.
 * Sem `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` e `NEXT_PUBLIC_POSTHOG_HOST` tudo vira no-op,
 * então testes, workers e ambientes locais sem configuração seguem iguais.
 */
let cliente: PostHog | null | undefined

function obterCliente(): PostHog | null {
  if (cliente !== undefined) return cliente
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST
  cliente = token && host ? new PostHog(token, { host }) : null
  return cliente
}

/** Propriedades enviadas junto do erro. Nunca passe nome, telefone, e-mail ou outro dado de cliente. */
export type ContextoDoErro = Record<string, string | number | boolean | null | undefined>

export function capturarErroServidor(error: unknown, contexto: ContextoDoErro = {}): void {
  if (process.env.NEXT_RUNTIME === 'edge') return
  try {
    obterCliente()?.captureException(error, { properties: { lado: 'servidor', ...contexto } })
  } catch {
    // Observabilidade nunca pode derrubar a requisição.
  }
}

/** Remove a query string: ela pode carregar telefone ou nome de cliente. */
export function caminhoSemQuery(caminho: string): string {
  return caminho.split('?')[0] ?? caminho
}

/** Apenas para testes. */
export function __reiniciarClientePostHog(): void {
  cliente = undefined
}
