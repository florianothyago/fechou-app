import {botV3} from '@/modules/comunicacao'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export async function GET(req:Request,{params}:{params:Promise<{telefone:string}>}){try{return Response.json(await botV3.conversa(req,(await params).telefone,'consultar'),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
