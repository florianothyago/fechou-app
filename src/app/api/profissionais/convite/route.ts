import {NextResponse} from 'next/server'
import {identidade} from '@/modules/identidade'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
import {sessionResponse} from '@/shared/http/session-response'
export const dynamic='force-dynamic'
export async function POST(request:Request){
 try{const ctx=extractTenantContext(request);return NextResponse.json(await identidade.invite(ctx, await request.json()),{status:201})}
 catch(error){return errorToHttpResponse(error)}
}
