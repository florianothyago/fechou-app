import type { TenantRequestContext } from '@/shared/http/tenant-context'
export type FinancialContext = TenantRequestContext
export interface CloseInput {
  agendamentoId: string; formaPagamento: string; reguaNome?: string; valorCobrado?: number; valorGorjeta?: number;
  fornecedorPrincipalId?: string; assistenteId?: string; taxaAssistente?: number
}
export interface IFinanceiroRepository {
  fechar(ctx: FinancialContext, input: CloseInput, operationId: string): Promise<any>
  pagar(ctx: FinancialContext, input: { profissionalId: string; valor: number }, operationId: string): Promise<any>
  estornar(ctx: FinancialContext, id: string, operationId: string): Promise<any>
  despesa(ctx: FinancialContext, input: { valor: number; descricao: string }, operationId: string): Promise<any>
  fecharCaixa(ctx: FinancialContext, date: string, operationId: string): Promise<any>
  resumo(ctx: FinancialContext, query: URLSearchParams): Promise<any>
  historico(ctx: FinancialContext, query: URLSearchParams): Promise<any>
  saldos(ctx: FinancialContext): Promise<any>
  profissional(ctx: FinancialContext): Promise<any>
}
