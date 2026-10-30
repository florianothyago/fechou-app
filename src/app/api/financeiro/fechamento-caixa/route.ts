import { NextResponse } from 'next/server'
import { caixaV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  try {
    const ctx=extractTenantContext(request)
    const body=await request.json(); const operationId=requestOperationId(request)
    const result=await caixaV3.fechar(ctx, body)
    return NextResponse.json(result, {headers:{'Idempotency-Key':operationId}})
  } catch(error) { return errorToHttpResponse(error) }
}
