import type {TenantRequestContext} from '@/shared/http/tenant-context'
export interface IClientesRepository {
 list(ctx:TenantRequestContext):Promise<any>
 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}):Promise<any>
 history(ctx:TenantRequestContext,id:string):Promise<any>
 queue(ctx:TenantRequestContext,now:Date):Promise<any>
}
