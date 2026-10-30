import { recusarOfertaEspera } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}){try{const {slug}=await params;const body=await req.json();return Response.json(await recusarOfertaEspera(slug,body.ofertaToken),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
