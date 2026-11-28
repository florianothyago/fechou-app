import { headers } from 'next/headers'
import { extractTenantContext, type TenantRequestContext } from '../http/tenant-context'

export async function lerSessaoParaObservabilidade(): Promise<TenantRequestContext | null> {
  try {
    // O proxy remove estes cabeçalhos nas rotas públicas e os recria após validar a sessão.
    const requestHeaders = await headers()
    if (!requestHeaders.get('x-session-version')) return null
    return extractTenantContext({ headers: requestHeaders })
  } catch {
    // Pode não haver contexto de requisição em erros de infraestrutura ou na pré-renderização.
    return null
  }
}
