import { atualizarHabilitacoes } from '@/modules/catalogo'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}) { try { const {id}=await params; return Response.json(await atualizarHabilitacoes(extractTenantContext(req),id,await req.json())) } catch(e) { return errorToHttpResponse(e) } }
