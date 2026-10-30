import { despesasV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{return Response.json(await despesasV3.recorrentes(extractTenantContext(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function POST(req:Request){try{return Response.json(await despesasV3.salvarRecorrente(extractTenantContext(req),await req.json()),{status:201})}catch(e){return errorToHttpResponse(e)}}
export const PUT=POST
