import {identidade} from '@/modules/identidade'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
import {sessionResponse} from '@/shared/http/session-response'
import { agendarEventoServidor } from '@/shared/observability/posthog-server'
export const dynamic='force-dynamic'
export async function POST(request:Request){
 try{
   const resultado = await identidade.register(await request.json())
   agendarEventoServidor({ evento: 'account_registered', usuarioId: resultado.userId })
   return sessionResponse(resultado)
 }
 catch(error){return errorToHttpResponse(error)}
}
