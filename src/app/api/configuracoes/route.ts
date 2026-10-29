import { NextResponse } from 'next/server'
import { configuracoes } from '@/modules/identidade'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
 try {
  const secao = new URL(request.url).searchParams.get('secao') ?? 'salao'
  return NextResponse.json(await configuracoes.get(extractTenantContext(request),secao),{headers:{'Cache-Control':'private, no-store'}})
 } catch(error) { return errorToHttpResponse(error) }
}
export async function PUT(request: Request) {
 try {
  const body = await request.json()
  const secao = typeof body?.secao === 'string' ? body.secao : 'salao'
  const dados = typeof body?.secao === 'string' ? body.dados : body
  return NextResponse.json(await configuracoes.put(extractTenantContext(request),secao,dados),{headers:{'Cache-Control':'private, no-store'}})
 } catch(error) { return errorToHttpResponse(error) }
}
