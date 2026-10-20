import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export async function POST(request:Request, {params}:{params:Promise<{id:string}>}) {
  try { const ctx=extractTenantContext(request); const {id}=await params; const key=requestOperationId(request)
    return NextResponse.json(await financeiro.estornar(ctx,id,key),{headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
