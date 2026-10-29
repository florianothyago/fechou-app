import { registrarBalcao } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { requestOperationId } from '@/shared/http/operation-id'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(request:Request, {params}:{params:Promise<{id:string}>}) {
 try { const key=requestOperationId(request); return Response.json(await registrarBalcao(extractTenantContext(request),(await params).id,'iniciar',key),{headers:{'Idempotency-Key':key}}) } catch(error) { return errorToHttpResponse(error) }
}
