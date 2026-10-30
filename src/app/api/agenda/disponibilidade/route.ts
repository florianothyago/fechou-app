import { NextResponse } from 'next/server'
import { availability, disponibilidadePublicaV3 } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
  try{const query=new URL(request.url).searchParams; return NextResponse.json(await (query.has('servicoId') ? disponibilidadePublicaV3(query) : availability(null,query)))}
  catch(error){return errorToHttpResponse(error)}
}
