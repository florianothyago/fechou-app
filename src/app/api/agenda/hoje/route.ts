import { rotinaHoje } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(request:Request) { try { return Response.json(await rotinaHoje(extractTenantContext(request),new URL(request.url).searchParams.get('data')), {headers:{'Cache-Control':'private, no-store'}}) } catch(error) { return errorToHttpResponse(error) } }
