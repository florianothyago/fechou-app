import { mensagensV3 } from '@/modules/comunicacao'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export async function GET(req:Request){try{return Response.json(await mensagensV3.modelos(extractTenantContext(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function PUT(req:Request){try{return Response.json(await mensagensV3.salvarModelos(extractTenantContext(req),await req.json()))}catch(e){return errorToHttpResponse(e)}}
