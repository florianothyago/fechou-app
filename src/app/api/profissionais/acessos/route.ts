import {NextResponse} from 'next/server'
import {identidade} from '@/modules/identidade'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{return NextResponse.json(await identidade.teamAccess(extractTenantContext(request)),{headers:{'Cache-Control':'no-store'}})}
 catch(error){return errorToHttpResponse(error)}
}
