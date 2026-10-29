import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { abrirCanalAoVivo } from '@/shared/live'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(request: Request) {
  try {
    const ctx = extractTenantContext(request)
    const stream = await abrirCanalAoVivo(ctx, request.headers.get('last-event-id'), request.signal)
    return new Response(stream, { headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    } })
  } catch (error) {
    return errorToHttpResponse(error)
  }
}
