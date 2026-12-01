import type { FinancialContext,FinancialMovementsQuery,FinancialQuery } from './application/ports/IFinanceiroRepository'
import { FecharAtendimentoUseCase, FinanceiroUseCases, computeClosingPlanOnTx } from './application/use-cases/FinanceiroUseCases'
import { ganhosProfissional } from './infrastructure/PrismaGanhosProfissional'
import { PrismaFinanceiroRepository } from './infrastructure/PrismaFinanceiroRepository'
import { PrismaFinanceiroCommandsFactory as PrismaFinanceiroCommandsFactoryImpl, PrismaFinanceiroTx as PrismaFinanceiroTxImpl } from './infrastructure/PrismaFinanceiroTx'
const financialQuery = (query: URLSearchParams): FinancialQuery => ({
 data: query.get('data') ?? undefined, ano: query.get('ano') ?? undefined,
 mes: query.get('mes') ?? undefined, periodo: query.get('periodo') ?? undefined,
})
const movementsQuery = (query: URLSearchParams): FinancialMovementsQuery => ({
 cursor: query.get('cursor') ?? undefined,
 limit: query.get('limit') ?? undefined,
 from: query.get('from') ?? undefined,
 to: query.get('to') ?? undefined,
 profissionalId: query.get('profissionalId') ?? undefined,
})
const repo = new PrismaFinanceiroRepository()
const useCases = new FinanceiroUseCases(repo, new PrismaFinanceiroCommandsFactoryImpl())
export const PrismaFinanceiroTx = PrismaFinanceiroTxImpl
export const PrismaFinanceiroCommandsFactory = PrismaFinanceiroCommandsFactoryImpl
export { FecharAtendimentoUseCase, FinanceiroUseCases, computeClosingPlanOnTx }
export type * from './application/ports/FinanceiroTx'
export const financeiro = {
 ganhos: ganhosProfissional,
 fechar: useCases.fechar.bind(useCases), fecharProjetado: useCases.fecharProjetado.bind(useCases), previaProjetada: useCases.previaProjetada.bind(useCases), previaFechamento: useCases.previaFechamento.bind(useCases), pagar: useCases.pagar.bind(useCases), estornar: useCases.estornar.bind(useCases), despesa: useCases.despesa.bind(useCases), fecharCaixa: useCases.fecharCaixa.bind(useCases), saldos: useCases.saldos.bind(useCases), profissional: useCases.profissional.bind(useCases),
 resumo: (ctx: FinancialContext, query: URLSearchParams) => useCases.resumo(ctx,financialQuery(query)),
 historico: (ctx: FinancialContext, query: URLSearchParams) => useCases.historico(ctx,financialQuery(query)),
 movimentos: (ctx: FinancialContext, query: URLSearchParams) => useCases.movimentos(ctx,movementsQuery(query)),
 closingContext: useCases.closingContext.bind(useCases),
}
export { calcularItemComissao,fecharAtendimento } from './domain/comissao/ComissionEngine'
export type * from './domain/comissao/types'

import { identidade } from '@/modules/identidade'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { ForbiddenError } from '@/shared/errors/domain-errors'
import { carregarDinheiroHoje } from './infrastructure/PrismaRotinaFinanceira'
export async function dinheiroRotinaHoje(ctx: TenantRequestContext, data: string, timeZone: string | null) {
 await identidade.authorizeActiveSession(ctx)
 if (ctx.role !== 'gestor') throw new ForbiddenError()
 return carregarDinheiroHoje(ctx.salonId, data, timeZone)
}

import { CaixaV3 } from './application/use-cases/CaixaV3'
import { PrismaCaixaV3 } from './infrastructure/PrismaCaixaV3'
const caixaApp=new CaixaV3(new PrismaCaixaV3())
export const caixaV3={previa:(ctx:TenantRequestContext,input:unknown)=>caixaApp.previa(ctx,input),ajustes:(ctx:TenantRequestContext,data:string)=>caixaApp.ajustes(ctx,data),ajustar:(ctx:TenantRequestContext,input:unknown)=>caixaApp.ajustar(ctx,input),dia:(ctx:TenantRequestContext,data:string)=>caixaApp.ler(ctx,data),fechar:(ctx:TenantRequestContext,input:unknown)=>caixaApp.fechar(ctx,input)}

import { DespesasV3 } from './application/use-cases/DespesasV3'
import { PrismaDespesasV3 } from './infrastructure/PrismaDespesasV3'
const despesasApp=new DespesasV3(new PrismaDespesasV3())
export const despesasV3={criar:(ctx:TenantRequestContext,input:unknown)=>despesasApp.criar(ctx,input),listar:(ctx:TenantRequestContext,mes:string)=>despesasApp.listar(ctx,mes),recorrentes:(ctx:TenantRequestContext)=>despesasApp.recorrentes(ctx),salvarRecorrente:(ctx:TenantRequestContext,input:unknown)=>despesasApp.salvarRecorrente(ctx,input),processar:(ctx:TenantRequestContext)=>despesasApp.processar(ctx.salonId,ctx)}
export const processarDespesasRecorrentes=(salonId:string,mes?:string)=>despesasApp.processar(salonId,null,mes)

import { consultarMes } from './infrastructure/PrismaMesV3'
import { mesCSV } from './application/queries/mes-v3'
export async function mesFinanceiroV3(ctx:TenantRequestContext,mes:string,csv=false){const result=await consultarMes(ctx,mes);return csv?mesCSV(result):result}

import { RepassesV3 } from './application/use-cases/RepassesV3'
import { PrismaRepassesV3 } from './infrastructure/PrismaRepassesV3'
const repassesApp=new RepassesV3(new PrismaRepassesV3())
export const repassesV3={salvar:(ctx:TenantRequestContext,id:string,input:unknown)=>repassesApp.salvar(ctx,id,input),listar:(ctx:TenantRequestContext)=>repassesApp.listar(ctx)}
import { registrarAluguel,estornarAluguel } from './infrastructure/PrismaAluguelV3'
export const aluguelV3={registrar:(ctx:TenantRequestContext,id:string,input:unknown,key:string)=>registrarAluguel(ctx,id,input,key),estornar:(ctx:TenantRequestContext,id:string,key:string)=>estornarAluguel(ctx,id,key)}
import { visaoGeral } from './infrastructure/PrismaVisaoGeral'
export const visaoGeralFinanceira=(ctx:TenantRequestContext,periodo:string,ref:string)=>visaoGeral(ctx,periodo,ref)
import { parcerias as consultarParcerias } from './infrastructure/PrismaParceriasV3'
export const parcerias=(ctx:TenantRequestContext,periodo:string,ref:string)=>consultarParcerias(ctx,periodo,ref)
