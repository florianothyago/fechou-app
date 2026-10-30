export interface FinancialQuery { data?: string; ano?: string; mes?: string; periodo?: string }
export interface FinancialMovementsQuery { cursor?: string; limit?: string; from?: string; to?: string; profissionalId?:string }
export interface CloseResult { proximoRepasse?: {quando:string;regra:string}|null; previewVersion?: string; creditosProfissionais?: { profissionalId: string; valor: number }[]; agendamentoId: string; status: string; valorTotal: number; valorCheio: number; descontoAplicado: number; gorjeta: number; formaPagamento: string; reguaUsada: string; comissao: { fatiaA: number; fatiaB: number; fatiaC: number; totalProfissional: number; lucroSalao: number } }
export interface PaymentResult { profissional: string; valorRepasse: number; saldoRestante: number }
export interface EntryResult { id: string; valor: number }
export interface CashClosingResult { id: string; data: string; totalCentavos: number }
import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation';
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork';
import type { FinanceiroTx } from './FinanceiroTx';
import type { ClosePreview,ClosingContextResult,FinancialMovementItem,FinancialMovementsResult,HistoricoResult,ProfissionalResult,ResumoResult,SaldosResult } from './FinanceiroResults';
export type { ClosePreview, FinancialMovementItem, FinancialMovementsResult }
export type FinancialContext = TenantRequestContext
export interface CloseInput {
  agendamentoId: string; formaPagamento: string; reguaNome?: string; valorCobrado?: number; valorGorjeta?: number;
  fornecedorPrincipalId?: string; assistenteId?: string; taxaAssistente?: number; expectedPreviewVersion?: string; anotacaoTecnica?: string; adicionalIds?: string[]
}
export type ClosePreviewInput = Omit<CloseInput, 'expectedPreviewVersion'>
export interface IFinanceiroRepository {
  forActor?(ctx: FinancialContext): IDurableOperation<FinanceiroTx> & IUnitOfWork<FinanceiroTx>
  fechar(ctx: FinancialContext, input: CloseInput, operationId: string): Promise<CloseResult>
  previaFechamento(ctx: FinancialContext, input: ClosePreviewInput): Promise<ClosePreview>
  pagar(ctx: FinancialContext, input: { profissionalId: string; valor: number }, operationId: string): Promise<PaymentResult>
  estornar(ctx: FinancialContext, id: string, operationId: string): Promise<EntryResult>
  despesa(ctx: FinancialContext, input: { valor: number; descricao: string }, operationId: string): Promise<EntryResult>
  fecharCaixa(ctx: FinancialContext, date: string, operationId: string): Promise<CashClosingResult>
  resumo(ctx: FinancialContext, query: FinancialQuery): Promise<ResumoResult>
  historico(ctx: FinancialContext, query: FinancialQuery): Promise<HistoricoResult>
  movimentos(ctx: FinancialContext, query: FinancialMovementsQuery): Promise<FinancialMovementsResult>
  saldos(ctx: FinancialContext): Promise<SaldosResult>
  profissional(ctx: FinancialContext): Promise<ProfissionalResult>
  closingContext(ctx: FinancialContext, id: string): Promise<ClosingContextResult>
}
