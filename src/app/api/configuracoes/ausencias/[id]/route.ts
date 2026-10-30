import { ausencias } from '@/modules/identidade'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await ausencias.remover(extractTenantContext(req),id))}catch(e){return errorToHttpResponse(e)}}
