import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const ctx = extractTenantContext(request)
    const body = await request.json()
    const result = await financeiro.previaFechamento(ctx, body)
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return errorToHttpResponse(error)
  }
}
