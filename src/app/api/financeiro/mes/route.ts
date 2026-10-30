import { mesFinanceiroV3 } from '@/modules/financeiro'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
export async function GET(req:Request){try{const q=new URL(req.url).searchParams,csv=q.get('formato')==='csv',result=await mesFinanceiroV3(extractTenantContext(req),q.get('mes')??'',csv);return csv?new Response(result as string,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="financeiro-${q.get('mes')}.csv"`,'Cache-Control':'no-store'}}):Response.json(result,{headers:{'Cache-Control':'no-store'}})}catch(e){return errorToHttpResponse(e)}}
