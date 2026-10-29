import { agenda, agendaActor } from '@/modules/agenda'
import { requestOperationId } from '@/shared/http/operation-id'
import { NextResponse } from 'next/server'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'

export async function PUT(request:Request){
  try{const actor=agendaActor(extractTenantContext(request)); const body=await request.json(); const key=requestOperationId(request)
    return NextResponse.json(await agenda.change(actor,'no-show',body,key),{status:200,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}

export async function DELETE(request:Request){
  try { const { desfazerNoShow } = await import('@/modules/agenda'); const ctx=extractTenantContext(request); const body=await request.json(); const key=requestOperationId(request)
    if (typeof body.id !== 'string' || !body.id.trim()) return NextResponse.json({erro:'id obrigatorio',code:'VALIDATION_ERROR'},{status:400})
    return NextResponse.json(await desfazerNoShow(ctx,body.id,key),{headers:{'Idempotency-Key':key}})
  } catch(error){return errorToHttpResponse(error)}
}
