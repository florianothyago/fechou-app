import { aluguelV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { requestOperationId } from '@/shared/http/operation-id'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;const row=await aluguelV3.registrar(extractTenantContext(req),id,await req.json(),requestOperationId(req));return Response.json({id:row.id,mes:row.mes,valor:row.valorCentavos/100,forma:row.forma,em:row.em.toISOString()},{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
