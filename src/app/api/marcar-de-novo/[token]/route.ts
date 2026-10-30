import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { resolverLinkPessoal } from '@/modules/clientes'
export async function GET(req:Request,{params}:{params:Promise<{token:string}>}) {try {const {token}=await params;return Response.json(await resolverLinkPessoal(token),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
