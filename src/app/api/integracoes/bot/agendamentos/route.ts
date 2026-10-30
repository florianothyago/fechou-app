import {botV3} from '@/modules/comunicacao'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export async function POST(req:Request){try{return Response.json(await botV3.criar(req),{status:201,headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
