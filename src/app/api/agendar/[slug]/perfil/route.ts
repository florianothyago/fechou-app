import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { completarPerfil, salaoPublico } from '@/modules/clientes'
import { bearerToken } from '@/shared/http/public-booking'
export async function PUT(req:Request,{params}:{params:Promise<{slug:string}>}) {try {const {slug}=await params;return Response.json(await completarPerfil(await salaoPublico(slug),bearerToken(req),await req.json()),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
