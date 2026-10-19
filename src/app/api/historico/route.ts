import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  try {
    const ctx=extractTenantContext(request)
    const result=await financeiro.historico(ctx, new URL(request.url).searchParams)
    return NextResponse.json(result)
  } catch(error) { return errorToHttpResponse(error) }
}
