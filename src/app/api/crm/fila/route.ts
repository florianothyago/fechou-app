import { mensagensV3 } from '@/modules/comunicacao'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export async function GET(req:Request){try{return Response.json(await mensagensV3.fila(extractTenantContext(req),new URL(req.url).searchParams.get('data')??undefined),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
