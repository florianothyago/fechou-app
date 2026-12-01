import { after } from 'next/server'
import { encerramentoServidor } from '@/shared/runtime/shutdown'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { sessaoRevogada } from '@/shared/http/session-revocation'
import type { SessionPayload } from '@/lib/auth'
import { abrirCanalAoVivo } from '@/shared/live'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(request: Request) {
  try {
    if (encerramentoServidor.signal.aborted) return new Response(null, { status: 503, headers: { 'Retry-After': '5' } })
    const ctx = extractTenantContext(request)
    const session: SessionPayload = { ...ctx, email: request.headers.get('x-user-email') ?? '', sessionVersion: request.headers.get('x-session-version') ?? undefined }
    let revogada: boolean
    try { revogada = await sessaoRevogada(session) } catch { return new Response(null, { status: 503, headers: { 'Retry-After': '5' } }) }
    if (revogada) return new Response(null, { status: 401 })
    if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
      after(() => encerramentoServidor.aguardar())
    }
    const stream = await abrirCanalAoVivo(ctx, request.headers.get('last-event-id'), request.signal, session)
    return new Response(stream, { headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    } })
  } catch (error) {
    return errorToHttpResponse(error)
  }
}
