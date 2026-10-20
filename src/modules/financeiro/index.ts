import { FinanceiroUseCases } from './application/use-cases/FinanceiroUseCases'
import { PrismaFinanceiroRepository } from './infrastructure/PrismaFinanceiroRepository'
export const financeiro = new FinanceiroUseCases(new PrismaFinanceiroRepository())
export { fecharAtendimento, calcularItemComissao } from './domain/comissao/ComissionEngine'
export type * from './domain/comissao/types'
