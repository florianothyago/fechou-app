import { receberStatusEmail } from '@/modules/comunicacao'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function POST(req:Request){try{const headers=Object.fromEntries(['svix-id','svix-timestamp','svix-signature'].map(k=>[k,req.headers.get(k)??'']));return Response.json(await receberStatusEmail(await req.text(),headers))}catch(e){return errorToHttpResponse(e)}}
