import { NextResponse } from 'next/server'
import { catalogo } from '@/modules/catalogo'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.execute('reguasServico','GET',ctx,input,query,await params),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}
