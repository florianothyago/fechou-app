import { modelosMeta } from '@/modules/comunicacao'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{return Response.json(await modelosMeta.listar(extractTenantContext(req)),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function PUT(req:Request){try{return Response.json(await modelosMeta.salvar(extractTenantContext(req),await req.json()),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
