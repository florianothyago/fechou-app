import { excluirFoto } from '@/modules/catalogo'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function DELETE(req:Request,{params}:{params:Promise<{id:string;fotoId:string}>}) { try { const {id,fotoId}=await params; return Response.json(await excluirFoto(extractTenantContext(req),id,fotoId)) } catch(e) { return errorToHttpResponse(e) } }
