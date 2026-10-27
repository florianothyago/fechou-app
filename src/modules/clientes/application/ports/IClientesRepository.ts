import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork';
import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { RetentionInput } from '../../domain/RetentionPolicy';
import type { HistoryResult,ListResult,SaveResult } from './ClientesResults';
export interface RetentionCandidate { id:string; nome:string; telefone:string; retention:RetentionInput }
export interface CustomerWrite { nome: string; telefone?: string; optOutComunicacao?: boolean }
export interface ClienteTx {
 activeCustomer(id: string): Promise<{ id: string } | null>
 insertCustomer(value: CustomerWrite): Promise<SaveResult>
 updateCustomer(id: string, value: CustomerWrite): Promise<SaveResult>
}
export interface CustomerHistorySnapshot {
 customer: { id: string; nome: string; telefone: string }
 appointments: {
  id: string; dataHora: Date; status: string
  profissional: { nome: string }
  servico: { nome: string; precoBase: number }
  adicionais: { adicional: { nome: string; preco: number } }[]
  pagamentos: { valorTotal: number; formaPagamento: string }[]
 }[]
}
export interface ICustomerHistoryRead {
 historyData(ctx: TenantRequestContext, id: string): Promise<CustomerHistorySnapshot | null>
}
export interface IClientesRepository extends ICustomerHistoryRead {
 list(ctx:TenantRequestContext):Promise<ListResult>
 unitOfWork(ctx:TenantRequestContext):IUnitOfWork<ClienteTx>
 save(ctx:TenantRequestContext,input:{id?:string;nome:string;telefone?:string;optOutComunicacao?:boolean}):Promise<SaveResult>
 history(ctx:TenantRequestContext,id:string):Promise<HistoryResult>
 retentionCandidates(ctx:TenantRequestContext,now:Date):Promise<RetentionCandidate[]>
}
