import { clientesV3 } from '@/modules/clientes'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await clientesV3.ficha(extractTenantContext(req),id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;return Response.json(await clientesV3.atualizar(extractTenantContext(req),id,await req.json()),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
