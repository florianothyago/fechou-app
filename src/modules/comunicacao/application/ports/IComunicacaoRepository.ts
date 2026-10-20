import type {TenantRequestContext} from '@/shared/http/tenant-context'
export interface GatewayResult {ok:boolean;error?:string;uncertain?:boolean}
export interface MessagingGateway {send(input:{url:string;secret:string|null;key:string;payload:Record<string,unknown>}):Promise<GatewayResult>}
export interface IComunicacaoRepository {
 claimEvent(salonId:string,owner:string,now:Date):Promise<any>
 planHook(salonId:string,claim:any,now:Date):Promise<any>
 failClaim(salonId:string,claim:any,reason:string,now:Date):Promise<void>
 claimMessage(salonId:string,owner:string,now:Date):Promise<any>
 completeMessage(salonId:string,message:any,result:GatewayResult,now:Date):Promise<boolean>
 prepare(ctx:TenantRequestContext,input:Record<string,any>,key:string,now:Date):Promise<any>
 list(ctx:TenantRequestContext):Promise<any>
 campaigns(ctx:TenantRequestContext):Promise<any>
 reminders(ctx:TenantRequestContext,key:string,now:Date):Promise<any>
}
