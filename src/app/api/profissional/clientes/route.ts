import { clientesProfissional } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(request:Request) { try {return Response.json(await clientesProfissional(extractTenantContext(request),new URL(request.url).searchParams.get('q')??''))} catch(error) {return errorToHttpResponse(error)} }
