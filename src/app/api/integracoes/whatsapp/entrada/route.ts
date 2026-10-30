import { callbacksWhatsapp } from '@/modules/comunicacao'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request){try{return Response.json(await callbacksWhatsapp('entrada',await req.text(),req.headers.get('x-fechou-timestamp')??'',req.headers.get('x-fechou-signature')??''),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
