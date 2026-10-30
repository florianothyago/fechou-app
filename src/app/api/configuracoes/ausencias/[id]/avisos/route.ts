import { ausencias } from '@/modules/identidade'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await ausencias.avisar(extractTenantContext(req),id,(await req.json()).agendamentoId))}catch(e){return errorToHttpResponse(e)}}
