import { NextResponse } from 'next/server'
import { clientesV3 } from '@/modules/clientes'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 try{return NextResponse.json(await clientesV3.origens(extractTenantContext(request)))}
 catch(error){return errorToHttpResponse(error)}
}
