import { clientesV3 } from '@/modules/clientes'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await clientesV3.cuidado(extractTenantContext(req),id,await req.json()),{status:201,headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function DELETE(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await clientesV3.removerCuidados(extractTenantContext(req),id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
