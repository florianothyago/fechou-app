import { caixaV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request){try{return Response.json(await caixaV3.previa(extractTenantContext(req),await req.json()),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
