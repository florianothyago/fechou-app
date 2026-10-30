import { destinoReservaCurta } from '@/modules/agenda'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request,{params}:{params:Promise<{codigo:string}>}){
 try {const {codigo}=await params;const location=await destinoReservaCurta(codigo);return new Response(null,{status:302,headers:{Location:new URL(location,req.url).toString(),'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})}catch(e){return errorToHttpResponse(e)}
}
