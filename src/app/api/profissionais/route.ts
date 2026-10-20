import { NextResponse } from 'next/server'
import { catalogo } from '@/modules/catalogo'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'

export async function GET(request:Request){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.execute('profissionais','GET',ctx,input,query,{}),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}

export async function POST(request:Request){
 try{const ctx=extractTenantContext(request);const input=await request.json();const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.execute('profissionais','POST',ctx,input,query,{}),{status:201})
 }catch(error){return errorToHttpResponse(error)}
}

export async function PUT(request:Request){
 try{const ctx=extractTenantContext(request);const input=await request.json();const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.execute('profissionais','PUT',ctx,input,query,{}),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}

export async function DELETE(request:Request){
 try{const ctx=extractTenantContext(request);const input={};const query=new URL(request.url).searchParams
 return NextResponse.json(await catalogo.execute('profissionais','DELETE',ctx,input,query,{}),{status:200})
 }catch(error){return errorToHttpResponse(error)}
}
