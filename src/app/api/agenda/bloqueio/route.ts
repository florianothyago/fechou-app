import { agenda, agendaActor } from '@/modules/agenda'
import { requestOperationId } from '@/shared/http/operation-id'
import { NextResponse } from 'next/server'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

export async function POST(request:Request){
  try{const actor=agendaActor(extractTenantContext(request)); const body=await request.json(); const key=requestOperationId(request)
    return NextResponse.json(await agenda.block(actor,body,key),{status:201,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}

export async function DELETE(request:Request){
  try{const actor=agendaActor(extractTenantContext(request));const body=await request.json();const key=requestOperationId(request)
    return NextResponse.json(await agenda.unblock(actor,body.agendamentoId,key),{headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
