import { NextResponse } from 'next/server'
import { parcerias } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{const q=new URL(request.url).searchParams;return NextResponse.json(await parcerias(extractTenantContext(request),q.get('periodo')??'',q.get('ref')??''))}
 catch(error){return errorToHttpResponse(error)}
}
