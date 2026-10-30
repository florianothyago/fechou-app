import { mensagensV3 } from '@/modules/comunicacao'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await mensagensV3.aberta(extractTenantContext(req),id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
