import { ForbiddenError,ValidationError } from '@/shared/errors/domain-errors'
import { requireRole } from '@/shared/http/tenant-context'
import { nonnegativeMoney,parseMovementsQuery,validateExpectedPreviewVersion } from '../../domain/FinancialPolicy'
import type { CloseInput,ClosePreviewInput,FinancialContext,FinancialMovementsQuery,FinancialQuery,IFinanceiroRepository } from '../ports/IFinanceiroRepository'
export class FinanceiroUseCases {
  constructor(private readonly repo: IFinanceiroRepository) {}
  private validateCloseBase(input: ClosePreviewInput) {
    if (!input.agendamentoId || !['dinheiro','pix','debito','credito_vista','credito_parcelado'].includes(input.formaPagamento)) throw new ValidationError('agendamentoId e formaPagamento sao obrigatorios e validos')
    for (const v of [input.valorCobrado, input.valorGorjeta, input.taxaAssistente]) if (v !== undefined) nonnegativeMoney(v)
  }
  fechar(ctx: FinancialContext, input: CloseInput, operationId: string) {
    return Promise.resolve().then(() => {
      this.validateCloseBase(input)
      validateExpectedPreviewVersion(input.expectedPreviewVersion)
      return this.repo.fechar(ctx, input, operationId)
    })
  }
  previaFechamento(ctx: FinancialContext, input: ClosePreviewInput & { expectedPreviewVersion?: unknown }) {
    return Promise.resolve().then(() => {
      if ('expectedPreviewVersion' in input && input.expectedPreviewVersion !== undefined) {
        throw new ValidationError('expectedPreviewVersion nao e permitido na previa')
      }
      this.validateCloseBase(input)
      return this.repo.previaFechamento(ctx, input)
    })
  }
  pagar(ctx: FinancialContext, input: { profissionalId: string; valor: number }, id: string) {
    requireRole(ctx, ['gestor'])
    if (!input.profissionalId || nonnegativeMoney(input.valor) <= 0) throw new ValidationError('profissionalId e valor sao obrigatorios')
    return this.repo.pagar(ctx, input, id)
  }
  estornar(ctx: FinancialContext, id: string, op: string) { requireRole(ctx, ['gestor']); return this.repo.estornar(ctx,id,op) }
  despesa(ctx: FinancialContext, input: { valor: number; descricao: string }, op: string) {
    requireRole(ctx, ['gestor']); if (nonnegativeMoney(input.valor) <= 0 || !input.descricao?.trim()) throw new ValidationError('Descrição e valor obrigatórios')
    return this.repo.despesa(ctx,input,op)
  }
  fecharCaixa(ctx: FinancialContext, date: string, op: string) { requireRole(ctx,['gestor']); return this.repo.fecharCaixa(ctx,date,op) }
  resumo(ctx: FinancialContext, q: FinancialQuery) { requireRole(ctx,['gestor']); return this.repo.resumo(ctx,q) }
  historico(ctx: FinancialContext, q: FinancialQuery) { requireRole(ctx,['gestor']); return this.repo.historico(ctx,q) }
  movimentos(ctx: FinancialContext, q: FinancialMovementsQuery) {
    return Promise.resolve().then(() => {
      requireRole(ctx, ['gestor'])
      parseMovementsQuery(q)
      return this.repo.movimentos(ctx, q)
    })
  }
  saldos(ctx: FinancialContext) { requireRole(ctx,['gestor']); return this.repo.saldos(ctx) }
  profissional(ctx: FinancialContext) { if(ctx.role!=='profissional') throw new ForbiddenError('Acesso restrito a profissionais'); return this.repo.profissional(ctx) }
  closingContext(ctx: FinancialContext, id: string) {
    if (!id) throw new ValidationError('agendamentoId obrigatorio')
    return this.repo.closingContext(ctx, id)
  }
}
