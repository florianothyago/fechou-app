import { liberarOfertaEspera } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await liberarOfertaEspera(extractTenantContext(req),id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
