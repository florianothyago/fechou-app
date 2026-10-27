export interface FinancialQuery { data?: string; ano?: string; mes?: string; periodo?: string }
export interface CloseResult { agendamentoId: string; status: string; valorTotal: number; valorCheio: number; descontoAplicado: number; gorjeta: number; formaPagamento: string; reguaUsada: string; comissao: { fatiaA: number; fatiaB: number; fatiaC: number; totalProfissional: number; lucroSalao: number } }
export interface PaymentResult { profissional: string; valorRepasse: number; saldoRestante: number }
export interface EntryResult { id: string; valor: number }
export interface CashClosingResult { id: string; data: string; totalCentavos: number }
import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { ClosePreview,ClosingContextResult,HistoricoResult,ProfissionalResult,ResumoResult,SaldosResult } from './FinanceiroResults';
export type { ClosePreview }
export type FinancialContext = TenantRequestContext
export interface CloseInput {
  agendamentoId: string; formaPagamento: string; reguaNome?: string; valorCobrado?: number; valorGorjeta?: number;
  fornecedorPrincipalId?: string; assistenteId?: string; taxaAssistente?: number; expectedPreviewVersion?: string
}
export type ClosePreviewInput = Omit<CloseInput, 'expectedPreviewVersion'>
export interface IFinanceiroRepository {
  fechar(ctx: FinancialContext, input: CloseInput, operationId: string): Promise<CloseResult>
  previaFechamento(ctx: FinancialContext, input: ClosePreviewInput): Promise<ClosePreview>
  pagar(ctx: FinancialContext, input: { profissionalId: string; valor: number }, operationId: string): Promise<PaymentResult>
  estornar(ctx: FinancialContext, id: string, operationId: string): Promise<EntryResult>
  despesa(ctx: FinancialContext, input: { valor: number; descricao: string }, operationId: string): Promise<EntryResult>
  fecharCaixa(ctx: FinancialContext, date: string, operationId: string): Promise<CashClosingResult>
  resumo(ctx: FinancialContext, query: FinancialQuery): Promise<ResumoResult>
  historico(ctx: FinancialContext, query: FinancialQuery): Promise<HistoricoResult>
  saldos(ctx: FinancialContext): Promise<SaldosResult>
  profissional(ctx: FinancialContext): Promise<ProfissionalResult>
  closingContext(ctx: FinancialContext, id: string): Promise<ClosingContextResult>
}
