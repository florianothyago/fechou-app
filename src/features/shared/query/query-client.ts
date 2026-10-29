import { QueryClient } from '@tanstack/react-query'
import { HttpError, type HttpErrorKind } from '../http/http-error'

/** Painéis ao vivo: 30 s (cartão dados-ao-vivo, regra 5). Cadastros podem passar 5 min por consulta. */
export const STALE_TIME_PADRAO_MS = 30_000
export const STALE_TIME_CADASTRO_MS = 5 * 60_000

const SEM_NOVA_TENTATIVA: ReadonlySet<HttpErrorKind> = new Set([
  'unauthenticated',
  'forbidden',
  'validation',
  'conflict',
  'not-found',
  'aborted',
  'invalid-response',
])

/** Erros de decisão (sessão, permissão, validação) não melhoram repetindo; rede e 5xx têm até 2 novas tentativas. */
export function retryDeLeitura(falhas: number, error: unknown): boolean {
  if (error instanceof HttpError && SEM_NOVA_TENTATIVA.has(error.kind)) return false
  return falhas < 2
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_PADRAO_MS,
        refetchOnWindowFocus: true,
        retry: retryDeLeitura,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined

/** Servidor: um cliente novo por requisição. Navegador: um único cliente (guia oficial do Next). */
export function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return makeQueryClient()
  browserQueryClient ??= makeQueryClient()
  return browserQueryClient
}

/** Só para testes: descarta o cliente do navegador. */
export function resetBrowserQueryClientForTests(): void {
  browserQueryClient?.clear()
  browserQueryClient = undefined
}
