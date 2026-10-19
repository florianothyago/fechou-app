import { NextResponse } from 'next/server'
import { agenda, catalog, resolvePublicSalon } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
import { bookingGrant, publicActor, publicActorCookie } from '@/shared/http/public-booking'
export const dynamic='force-dynamic'
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){
  try{const {slug}=await params;const query=new URL(request.url).searchParams;query.set('slug',slug)
    return NextResponse.json(await catalog(null,query),{headers:{'Set-Cookie':await publicActorCookie(request)}})
  }catch(error){return errorToHttpResponse(error)}
}
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
  try{const {slug}=await params;const body=await request.json();const actorId=await publicActor(request)
    const salonId=await resolvePublicSalon(slug),key=requestOperationId(request)
    const result=await agenda.create({salonId,actorId,role:'public'},{profissionalId:body.profissionalId,servicoId:body.servicoId,dataHora:body.dataHora,clienteNome:body.clienteNome,clienteTelefone:body.clienteTelefone??'',upsellIds:body.upsellIds??[]},key)
    return NextResponse.json({...result,ok:true,mensagem:`Agendamento confirmado! ${result.cliente} as ${result.horario} com ${result.profissional}`,accessToken:result.accessToken},{status:201,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
