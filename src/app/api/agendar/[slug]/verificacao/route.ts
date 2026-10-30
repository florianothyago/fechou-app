import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { iniciarVerificacao, confirmarVerificacao, salaoPublico } from '@/modules/clientes'
export async function POST(req:Request,{params}:{params:Promise<{slug:string}>}) {try {const {slug}=await params,body=await req.json();return Response.json(await iniciarVerificacao(await salaoPublico(slug),body.telefone),{status:202,headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
export async function PUT(req:Request,{params}:{params:Promise<{slug:string}>}) {try {const {slug}=await params,body=await req.json();return Response.json(await confirmarVerificacao(await salaoPublico(slug),body.telefone,body.codigo),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
