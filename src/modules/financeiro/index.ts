import type { FinancialContext,FinancialMovementsQuery,FinancialQuery } from './application/ports/IFinanceiroRepository'
import { FinanceiroUseCases } from './application/use-cases/FinanceiroUseCases'
import { PrismaFinanceiroRepository } from './infrastructure/PrismaFinanceiroRepository'
const financialQuery = (query: URLSearchParams): FinancialQuery => ({
 data: query.get('data') ?? undefined, ano: query.get('ano') ?? undefined,
 mes: query.get('mes') ?? undefined, periodo: query.get('periodo') ?? undefined,
})
const movementsQuery = (query: URLSearchParams): FinancialMovementsQuery => ({
 cursor: query.get('cursor') ?? undefined,
 limit: query.get('limit') ?? undefined,
 from: query.get('from') ?? undefined,
 to: query.get('to') ?? undefined,
})
const useCases = new FinanceiroUseCases(new PrismaFinanceiroRepository())
export const financeiro = {
 fechar: useCases.fechar.bind(useCases), previaFechamento: useCases.previaFechamento.bind(useCases), pagar: useCases.pagar.bind(useCases), estornar: useCases.estornar.bind(useCases), despesa: useCases.despesa.bind(useCases), fecharCaixa: useCases.fecharCaixa.bind(useCases), saldos: useCases.saldos.bind(useCases), profissional: useCases.profissional.bind(useCases),
 resumo: (ctx: FinancialContext, query: URLSearchParams) => useCases.resumo(ctx,financialQuery(query)),
 historico: (ctx: FinancialContext, query: URLSearchParams) => useCases.historico(ctx,financialQuery(query)),
 movimentos: (ctx: FinancialContext, query: URLSearchParams) => useCases.movimentos(ctx,movementsQuery(query)),
 closingContext: useCases.closingContext.bind(useCases),
}
export { calcularItemComissao,fecharAtendimento } from './domain/comissao/ComissionEngine'
export type * from './domain/comissao/types'
