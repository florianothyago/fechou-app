import { visaoGeralFinanceira } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{const q=new URL(req.url).searchParams;return Response.json(await visaoGeralFinanceira(extractTenantContext(req),q.get('periodo')??'',q.get('ref')??''),{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
