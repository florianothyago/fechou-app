import { postarFoto, ordenarFotos } from '@/modules/catalogo'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { ValidationError } from '@/shared/errors/domain-errors'
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) { try { const ctx=extractTenantContext(req), {id}=await params, form=await req.formData(), file=form.get('arquivo'); if(!(file instanceof File)) throw new ValidationError('Arquivo obrigatório'); if(file.size>10*1024*1024) throw new ValidationError('Arquivo excede o limite'); return Response.json(await postarFoto(ctx,id,form.get('autorizacao'),new Uint8Array(await file.arrayBuffer())),{status:201}) } catch(e) { return errorToHttpResponse(e) } }
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}) { try { const {id}=await params, body=await req.json(); return Response.json(await ordenarFotos(extractTenantContext(req),id,body.ordem)) } catch(e) { return errorToHttpResponse(e) } }
