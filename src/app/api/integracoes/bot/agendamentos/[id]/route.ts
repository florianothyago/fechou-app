import {botV3} from '@/modules/comunicacao'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
type Params={params:Promise<{id:string}>}
export async function GET(req:Request,{params}:Params){try{return Response.json(await botV3.ler(req,(await params).id),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function PUT(req:Request,{params}:Params){try{return Response.json(await botV3.alterar(req,(await params).id,'reagendar'),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function DELETE(req:Request,{params}:Params){try{return Response.json(await botV3.alterar(req,(await params).id,'cancelar'),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
