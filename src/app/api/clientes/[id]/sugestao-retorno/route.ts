import { sugestaoRetornoCliente } from '@/modules/agenda'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 try {const {id}=await params;return Response.json(await sugestaoRetornoCliente(extractTenantContext(req),id,new URL(req.url).searchParams.get('profissionalId')??''),{headers:{'Cache-Control':'no-store'}})} catch(e){return errorToHttpResponse(e)}
}
