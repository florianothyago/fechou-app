import { catalogo } from '@/modules/catalogo'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { NextResponse } from 'next/server'
export const dynamic='force-dynamic'

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.listarReguasServico(ctx,await params),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}
