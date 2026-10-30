import { ofertasCancelamento } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { bookingActor, bearerToken } from '@/shared/http/public-booking'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {try {const {id}=await params;const actor=await bookingActor(bearerToken(req),id);return Response.json(await ofertasCancelamento(actor,id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
