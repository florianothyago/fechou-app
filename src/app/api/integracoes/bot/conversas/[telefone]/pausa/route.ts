import {botV3} from '@/modules/comunicacao'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
type Params={params:Promise<{telefone:string}>}
export async function POST(req:Request,{params}:Params){try{return Response.json(await botV3.conversa(req,(await params).telefone,'pausar'),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function DELETE(req:Request,{params}:Params){try{return Response.json(await botV3.conversa(req,(await params).telefone,'retomar'),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
