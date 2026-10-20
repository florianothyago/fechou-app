import {NextResponse} from 'next/server'
import {comunicacao} from '@/modules/comunicacao'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {requestOperationId} from '@/shared/http/operation-id'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{const ctx=extractTenantContext(request);return NextResponse.json(await comunicacao.campaigns(ctx),{status:200})}
 catch(error){return errorToHttpResponse(error)}
}
export async function POST(request:Request){
 try{const ctx=extractTenantContext(request);return NextResponse.json(await comunicacao.send(ctx,{...await request.json(),tipo:'PROMOCAO'},requestOperationId(request)),{status:201})}
 catch(error){return errorToHttpResponse(error)}
}
