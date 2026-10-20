import {NextResponse} from 'next/server'
import {clientes} from '@/modules/clientes'
import {extractTenantContext} from '@/shared/http/tenant-context'
import {errorToHttpResponse} from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request) {
 try{const ctx=extractTenantContext(request);return NextResponse.json(await clientes.queue(ctx),{status:200})}
 catch(error){return errorToHttpResponse(error)}
}
