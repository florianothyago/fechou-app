import { NextResponse } from 'next/server'
import { professionalAgenda } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
  try{return NextResponse.json(await professionalAgenda(extractTenantContext(request),new URL(request.url).searchParams))}
  catch(error){return errorToHttpResponse(error)}
}
