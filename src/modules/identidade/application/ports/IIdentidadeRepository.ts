import type { TenantRequestContext } from '@/shared/http/tenant-context'
export interface IIdentidadeRepository {
 salon(salonId:string):Promise<any>
 userByEmail(email:string):Promise<any>
 register(input:{nome:string;email:string;senhaHash:string;nomeSalao:string;slug:string}):Promise<any>
 inviteTarget(salonId:string,profissionalId:string,email:string):Promise<any>
 accept(salonId:string,profissionalId:string,email:string,passwordHash:string):Promise<any>
 me(ctx:TenantRequestContext):Promise<any>
 config(ctx:TenantRequestContext,input?:Record<string,any>):Promise<any>
 onboarding(ctx:TenantRequestContext):Promise<any>
}
export interface IIdentityCrypto {
 hash(password:string):Promise<string>;verify(password:string,hash:string):Promise<boolean>
 signSession(payload:any):Promise<string>;signInvite(payload:any):Promise<string>;verifyInvite(token:string):Promise<any>
}
