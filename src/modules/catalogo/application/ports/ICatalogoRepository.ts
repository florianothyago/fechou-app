import type {TenantRequestContext} from '@/shared/http/tenant-context'
export interface ICatalogoRepository {execute(resource:string,method:string,ctx:TenantRequestContext,input:Record<string,any>,query:URLSearchParams,params:Record<string,string>):Promise<any>}
