import { ocupacaoSemana } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(request:Request) { try { return Response.json(await ocupacaoSemana(extractTenantContext(request),new URL(request.url).searchParams.get('inicio'))) } catch(error) { return errorToHttpResponse(error) } }
