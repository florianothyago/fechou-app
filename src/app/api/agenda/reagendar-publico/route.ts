import { NextResponse } from 'next/server'
import { agenda } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
import { bookingActor } from '@/shared/http/public-booking'
export async function PUT(request:Request){
  try{const {accessToken,...body}=await request.json();const actor=await bookingActor(accessToken??'',body.agendamentoId);const key=requestOperationId(request)
    return NextResponse.json(await agenda.change(actor,'reagendar',body,key),{headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
