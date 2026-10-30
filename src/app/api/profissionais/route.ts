import { catalogo } from '@/modules/catalogo'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { NextResponse } from 'next/server'
export const dynamic='force-dynamic'

export async function GET(request:Request){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.listarProfissionais(ctx,query.get('incluirInativos')==='1'),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}

export async function POST(request:Request){
 try{const ctx=extractTenantContext(request);const input=await request.json();const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.criarProfissional(ctx, input),{status:201})
 }catch(error){return errorToHttpResponse(error)}
}

export async function PUT(request:Request){
 try{const ctx=extractTenantContext(request);const input=await request.json();const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.atualizarProfissional(ctx, input),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}

export async function DELETE(request:Request){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.removerProfissional(ctx, {id: query.get('id') ?? ''}),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}
