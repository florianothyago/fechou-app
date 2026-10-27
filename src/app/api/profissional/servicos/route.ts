import { catalogo } from '@/modules/catalogo'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { NextResponse } from 'next/server'
export const dynamic='force-dynamic'

export async function GET(request:Request){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.listarServicosProfissional(ctx),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}
