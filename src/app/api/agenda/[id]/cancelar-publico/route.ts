import { NextResponse } from 'next/server'
import { agenda } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
import { bookingActor } from '@/shared/http/public-booking'
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{const {id}=await params;const {accessToken}=await request.json();const actor=await bookingActor(accessToken??'',id);const key=requestOperationId(request)
    return NextResponse.json(await agenda.change(actor,'cancelar',{agendamentoId:id},key),{headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
