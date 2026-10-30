import { vitrinePublica } from '@/modules/catalogo'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}) { try { const {slug}=await params; return Response.json(await vitrinePublica(slug),{headers:{'Cache-Control':'public, max-age=60'}}) } catch(e) { return errorToHttpResponse(e) } }
