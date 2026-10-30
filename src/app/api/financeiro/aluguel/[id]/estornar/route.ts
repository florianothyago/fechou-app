import { aluguelV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { requestOperationId } from '@/shared/http/operation-id'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;const row=await aluguelV3.estornar(extractTenantContext(req),id,requestOperationId(req));return Response.json({id:row.id,estornoDeId:row.estornoDeId,mes:row.mes,valor:row.valorCentavos/100,em:row.em.toISOString()},{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
