import { agenda, agendaActor } from '@/modules/agenda'
import { requestOperationId } from '@/shared/http/operation-id'
import { NextResponse } from 'next/server'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

export async function POST(request:Request, {params}:{params:Promise<{id:string}>}){
  try{const actor=agendaActor(extractTenantContext(request)); const body=await request.json(); body.agendamentoId=(await params).id; const key=requestOperationId(request)
    return NextResponse.json(await agenda.change(actor,'adicional',body,key),{status:200,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
