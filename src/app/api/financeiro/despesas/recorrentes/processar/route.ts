import { despesasV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request){try{return Response.json(await despesasV3.processar(extractTenantContext(req)))}catch(e){return errorToHttpResponse(e)}}
