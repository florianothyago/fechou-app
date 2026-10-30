import { confirmarReserva, agendaActor } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { requestOperationId } from '@/shared/http/operation-id'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {try {const {id}=await params;return Response.json(await confirmarReserva(agendaActor(extractTenantContext(req)),id,requestOperationId(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
