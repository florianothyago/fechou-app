import { vitrinePublica } from '@/modules/catalogo'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { publicActorCookie } from '@/shared/http/public-booking'
import { unstable_cache } from 'next/cache'
const cachedVitrine=unstable_cache(vitrinePublica,['vitrine-v3'],{revalidate:60})
export async function GET(req:Request,{params}:{params:Promise<{slug:string}>}) { try { const {slug}=await params; return Response.json(await cachedVitrine(slug),{headers:{'Cache-Control':'private, no-store','Set-Cookie':await publicActorCookie(req)}}) } catch(e) { return errorToHttpResponse(e) } }
