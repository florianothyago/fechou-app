import { repassesV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await repassesV3.salvar(extractTenantContext(req),id,await req.json()),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
