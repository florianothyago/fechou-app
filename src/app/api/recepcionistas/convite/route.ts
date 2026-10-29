import { NextResponse } from 'next/server'
import { identidade } from '@/modules/identidade'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(request: Request) {
 try { return NextResponse.json(await identidade.inviteReceptionist(extractTenantContext(request), await request.json()), {status: 201}) }
 catch (error) { return errorToHttpResponse(error) }
}
