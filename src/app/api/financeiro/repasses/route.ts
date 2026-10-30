import { repassesV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{return Response.json(await repassesV3.listar(extractTenantContext(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
