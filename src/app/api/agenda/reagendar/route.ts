import { agenda, agendaActor } from '@/modules/agenda'
import { requestOperationId } from '@/shared/http/operation-id'
import { NextResponse } from 'next/server'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

export async function PUT(request:Request){
  try{const actor=agendaActor(extractTenantContext(request)); const body=await request.json(); const key=requestOperationId(request)
    return NextResponse.json(await agenda.change(actor,'reagendar',body,key),{status:200,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
