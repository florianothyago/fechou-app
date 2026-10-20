import {NextResponse} from 'next/server'
import {identidade} from '@/modules/identidade'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
import {sessionResponse} from '@/shared/http/session-response'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{return NextResponse.json(await identidade.previewInvite(new URL(request.url).searchParams.get('token')??''),{status:200})}
 catch(error){return errorToHttpResponse(error)}
}
export async function POST(request:Request){
 try{return sessionResponse(await identidade.acceptInvite(await request.json()), 201)}
 catch(error){return errorToHttpResponse(error)}
}
