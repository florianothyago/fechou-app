import { NextResponse } from 'next/server'
import { agenda, catalog, resolvePublicSalon, resumoMinhaReserva, entrarListaEspera } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
import { bookingGrant, customerIdentity, publicActor, publicActorCookie } from '@/shared/http/public-booking'
import { ForbiddenError } from '@/shared/errors/domain-errors'
import { agendarEventoServidor } from '@/shared/observability/posthog-server'
export const dynamic='force-dynamic'
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){
  try{const {slug}=await params;const query=new URL(request.url).searchParams;query.set('slug',slug)
    return NextResponse.json(await catalog(null,query),{headers:{'Set-Cookie':await publicActorCookie(request)}})
  }catch(error){return errorToHttpResponse(error)}
}
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
  try{const {slug}=await params;const body=await request.json();const actorId=await publicActor(request)
    const salonId=await resolvePublicSalon(slug),key=requestOperationId(request)
    if(body.listaEspera){
      const { criada, ...listaEspera } = await entrarListaEspera(salonId,{servicoId:body.servicoId,profissionalId:body.profissionalId,clienteNome:body.clienteNome,clienteTelefone:body.clienteTelefone??'',data:body.listaEspera.data,periodo:body.listaEspera.periodo,origem:body.origem})
      if (criada) agendarEventoServidor({ evento: 'public_waitlist_joined', salonId })
      return NextResponse.json({listaEspera},{status:201,headers:{'Cache-Control':'no-store'}})
    }
    // Marcar de novo (BR-CLI-010): o grant do link pessoal comprova a cliente; nome e telefone não são pedidos.
    const verificada=body.grantCliente?await customerIdentity(String(body.grantCliente)):null
    if(verificada&&verificada.salonId!==salonId)throw new ForbiddenError('Autorização de outro salão')
    let criada = false
    const result=await agenda.create({salonId,actorId,role:'public'},{...(verificada?{clienteVerificadoId:verificada.clienteId}:{}),profissionalId:body.profissionalId,servicoId:body.servicoId,dataHora:body.dataHora,clienteNome:body.clienteNome,clienteTelefone:body.clienteTelefone??'',upsellIds:body.upsellIds??[],origem:body.origem,ofertaToken:body.ofertaToken},key, () => { criada = true })
    if (criada) agendarEventoServidor({ evento: 'public_booking_created', salonId })
    const resumo=await resumoMinhaReserva({salonId,actorId,role:'public',bookingId:result.id},result.id)
    const reserva={id:result.id,dataHoraCivil:resumo.dataHoraCivil,comoChegar:resumo.comoChegar,linkMinhaReserva:result.codigoCurto?`/r/${result.codigoCurto}`:`/${slug}/reagendar/${result.accessToken}`}
    return NextResponse.json({...result,reserva,ok:true,mensagem:`Agendamento confirmado! ${String(body.clienteNome??'').trim()} as ${result.horario} com ${result.profissional}`,accessToken:result.accessToken},{status:201,headers:{'Idempotency-Key':key}})
  }catch(error){return errorToHttpResponse(error)}
}
