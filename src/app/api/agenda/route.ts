import { agenda, agendaActor } from '@/modules/agenda'
import { requestOperationId } from '@/shared/http/operation-id'
import { NextResponse } from 'next/server'
import { list } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
  try{return NextResponse.json(await list(extractTenantContext(request),new URL(request.url).searchParams))}
  catch(error){return errorToHttpResponse(error)}
}

export async function POST(request:Request){
  try{const actor=agendaActor(extractTenantContext(request)); const body=await request.json(); const key=requestOperationId(request)
    return NextResponse.json(await agenda.create(actor,body,key),{status:201,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
