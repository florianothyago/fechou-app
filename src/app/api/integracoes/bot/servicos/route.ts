import {botV3} from '@/modules/comunicacao'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export async function GET(req:Request){try{return Response.json(await botV3.servicos(req),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
