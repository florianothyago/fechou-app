import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { RetentionInput } from '../../domain/RetentionPolicy';
import type { HistoryResult,ListResult,SaveResult } from './ClientesResults';
export interface RetentionCandidate { id:string; nome:string; telefone:string; retention:RetentionInput }
export interface IClientesRepository {
 list(ctx:TenantRequestContext):Promise<ListResult>
 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}):Promise<SaveResult>
 history(ctx:TenantRequestContext,id:string):Promise<HistoryResult>
 retentionCandidates(ctx:TenantRequestContext,now:Date):Promise<RetentionCandidate[]>
}
