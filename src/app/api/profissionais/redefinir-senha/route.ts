import {NextResponse} from 'next/server'
import {identidade} from '@/modules/identidade'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function POST(request:Request){
 try{return NextResponse.json(await identidade.resetLink(extractTenantContext(request),await request.json()),{status:201,headers:{'Cache-Control':'no-store'}})}
 catch(error){return errorToHttpResponse(error)}
}
