import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  try {
    const ctx=extractTenantContext(request)
    const body=await request.json(); const operationId=requestOperationId(request)
    const result=await financeiro.fecharProjetado(ctx, body, operationId)
    return NextResponse.json(result, {headers:{'Idempotency-Key':operationId, 'Cache-Control':'private, no-store'}})
  } catch(error) { return errorToHttpResponse(error) }
}
