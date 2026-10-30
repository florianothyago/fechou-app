import { caixaV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{return Response.json(await caixaV3.ajustes(extractTenantContext(req),new URL(req.url).searchParams.get('data')??''),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function POST(req:Request){try{return Response.json(await caixaV3.ajustar(extractTenantContext(req),await req.json()),{status:201,headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
