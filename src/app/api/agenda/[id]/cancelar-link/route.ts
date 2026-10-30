import { cancelarPeloLink } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { bookingActor, bearerToken } from '@/shared/http/public-booking'
import { requestOperationId } from '@/shared/http/operation-id'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {try {const {id}=await params;const actor=await bookingActor(bearerToken(req),id);return Response.json(await cancelarPeloLink(actor,id,(await req.json()).motivo,requestOperationId(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
