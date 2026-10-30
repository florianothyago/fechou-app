import { NextResponse } from 'next/server'
import { financeiro } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { ValidationError } from '@/shared/errors/domain-errors'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  try {
    const ctx = extractTenantContext(request), params = new URL(request.url).searchParams
    const periodo = params.get('periodo'), ref = params.get('ref')
    if (!periodo || !ref) throw new ValidationError('Informe periodo e ref')
    return NextResponse.json(await financeiro.ganhos(ctx, periodo, ref), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) { return errorToHttpResponse(error) }
}
