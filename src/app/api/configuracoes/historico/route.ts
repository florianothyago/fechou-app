import { NextResponse } from 'next/server'
import { configuracoes } from '@/modules/identidade'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
 try { return NextResponse.json(await configuracoes.historico(extractTenantContext(request)),{headers:{'Cache-Control':'private, no-store'}}) }
 catch(error) { return errorToHttpResponse(error) }
}
