import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { extractTenantContext } from '@/shared/http/tenant-context'
export const dynamic = 'force-dynamic'
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const ctx = extractTenantContext(request)
    return NextResponse.json(await financeiro.closingContext(ctx, (await params).id), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) { return errorToHttpResponse(error) }
}
