import { headers } from 'next/headers'
import { extractTenantContext, type TenantRequestContext } from '../http/tenant-context'

export function lerSessaoDosHeaders(requestHeaders: Pick<Headers, 'get'>): TenantRequestContext | null {
  try {
    // O proxy remove estes cabeçalhos nas rotas públicas e os recria após validar a sessão.
    if (!requestHeaders.get('x-session-version')) return null
    return extractTenantContext({ headers: requestHeaders })
  } catch {
    return null
  }
}

export async function lerSessaoParaObservabilidade(): Promise<TenantRequestContext | null> {
  try {
    return lerSessaoDosHeaders(await headers())
  } catch {
    // Pode não haver contexto de requisição na pré-renderização ou fora dos handlers.
    return null
  }
}
