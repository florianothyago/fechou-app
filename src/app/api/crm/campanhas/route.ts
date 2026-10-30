import {NextResponse} from 'next/server'
import {comunicacao,mensagensV3} from '@/modules/comunicacao'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {requestOperationId} from '@/shared/http/operation-id'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{const ctx=extractTenantContext(request);return NextResponse.json(await comunicacao.campaigns(ctx),{status:200})}
 catch(error){return errorToHttpResponse(error)}
}
export async function POST(request:Request){
 try{const ctx=extractTenantContext(request),body=await request.json(),key=requestOperationId(request);return NextResponse.json(body.publico?await mensagensV3.campanha(ctx,body,key):await comunicacao.send(ctx,{...body,tipo:'PROMOCAO'},key),{status:201})}
 catch(error){return errorToHttpResponse(error)}
}
