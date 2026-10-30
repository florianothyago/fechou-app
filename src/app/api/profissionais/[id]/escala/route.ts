import { obterEscala, atualizarEscala } from '@/modules/identidade'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { extractTenantContext } from '@/shared/http/tenant-context'
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) { try { const {id}=await params; return Response.json(await obterEscala(extractTenantContext(request),id),{headers:{'Cache-Control':'private, no-store'}}) } catch(e) { return errorToHttpResponse(e) } }
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}) { try { const {id}=await params; return Response.json(await atualizarEscala(extractTenantContext(request),id,await request.json())) } catch(e) { return errorToHttpResponse(e) } }
