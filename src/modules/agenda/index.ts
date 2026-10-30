import { requireRole } from '@/shared/http/tenant-context'
import { metricasOcupacao } from './application/queries/balcao'
import { identidade } from '@/modules/identidade'
import { dinheiroRotinaHoje } from '@/modules/financeiro'
import { NotFoundError } from '@/shared/errors/domain-errors'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { AgendaQuery, PublicBookingSummary } from './application/ports/IAgendaReadRepository'
import type { AgendaActor } from './application/ports/IAgendaRepository'
import { availability as availabilityQuery } from './application/queries/availability'
import { catalog as catalogQuery } from './application/queries/catalog'
import { day as dayQuery } from './application/queries/day'
import { grid as gridQuery } from './application/queries/grid'
import { list as listQuery } from './application/queries/list'
import { month as monthQuery } from './application/queries/month'
import { professionalAgenda as professionalAgendaQuery } from './application/queries/professionalAgenda'
import { publicBookingSummary as publicBookingSummaryQuery } from './application/queries/publicBookingSummary'
import { publicCatalog as publicCatalogQuery } from './application/queries/publicCatalog'
import {
  AgendaUseCases,
  AlterarReservaUseCase,
  BloquearHorarioUseCase,
  CriarReservaUseCase,
} from './application/use-cases/AgendaUseCases'
import { PrismaAgendaReadRepository } from './infrastructure/PrismaAgendaReadRepository'
import { PrismaAgendaRepository } from './infrastructure/PrismaAgendaRepository'
import {
  LocalBookingAccessTokens as LocalBookingAccessTokensImpl,
  PrismaAgendaCommandsFactory as PrismaAgendaCommandsFactoryImpl,
  PrismaAgendaTx as PrismaAgendaTxImpl,
} from './infrastructure/PrismaAgendaTx'
export const agenda = new AgendaUseCases(
  new PrismaAgendaRepository(),
  new PrismaAgendaCommandsFactoryImpl(),
)
export const PrismaAgendaTx = PrismaAgendaTxImpl
export const PrismaAgendaCommandsFactory = PrismaAgendaCommandsFactoryImpl
export const LocalBookingAccessTokens = LocalBookingAccessTokensImpl
export { AgendaUseCases, AlterarReservaUseCase, BloquearHorarioUseCase, CriarReservaUseCase }
export type * from './application/ports/AgendaTx'
export const agendaActor = (ctx:TenantRequestContext) => ({salonId:ctx.salonId,actorId:`user:${ctx.userId}`,role:ctx.role,profissionalId:ctx.profissionalId})
export type { AgendaActor } from './application/ports/IAgendaRepository'
export type { PublicBookingSummary } from './application/ports/IAgendaReadRepository'
const reads = new PrismaAgendaReadRepository()
const agendaQuery = (query: URLSearchParams): AgendaQuery => ({
 data: query.get('data') ?? undefined, mes: query.get('mes') ?? undefined,
 inicio: query.get('inicio') ?? undefined, fim: query.get('fim') ?? undefined,
 slug: query.get('slug') ?? undefined, profissional: query.get('profissional') ?? undefined,
 profissionalId: query.get('profissionalId') ?? undefined, duracaoServico: query.get('duracaoServico') ?? undefined,
})
export const list = async (ctx: TenantRequestContext | null, query: URLSearchParams) => { if (ctx) await identidade.authorizeActiveSession(ctx); return listQuery(ctx,agendaQuery(query),reads) }
export const grid = async (ctx: TenantRequestContext | null, query: URLSearchParams) => { if (ctx) await identidade.authorizeActiveSession(ctx); return gridQuery(ctx,agendaQuery(query),reads) }
export const day = async (ctx: TenantRequestContext | null, query: URLSearchParams) => { if (ctx) await identidade.authorizeActiveSession(ctx); return dayQuery(ctx,agendaQuery(query),reads) }
export const month = async (ctx: TenantRequestContext | null, query: URLSearchParams) => { if (ctx) await identidade.authorizeActiveSession(ctx); return monthQuery(ctx,agendaQuery(query),reads) }
export const availability = (ctx: TenantRequestContext | null, query: URLSearchParams) => availabilityQuery(ctx,agendaQuery(query),reads)
export const publicCatalog = (ctx: TenantRequestContext | null, query: URLSearchParams) => publicCatalogQuery(ctx,agendaQuery(query),reads)
export const professionalAgenda = (ctx: TenantRequestContext | null, query: URLSearchParams) => professionalAgendaQuery(ctx,agendaQuery(query),reads)
export const catalog = (ctx: TenantRequestContext | null, query: URLSearchParams) => catalogQuery(ctx,agendaQuery(query),reads)
export const publicBookingSummary = (actor: AgendaActor, bookingId: string): Promise<PublicBookingSummary> =>
  publicBookingSummaryQuery(actor, bookingId, reads)
export async function resolvePublicSalon(slug:string) { const salon=await reads.salonBySlug(slug); if(!salon) throw new NotFoundError('Salao nao encontrado'); return salon.id }

import { RegistrarBalcaoUseCase } from './application/use-cases/RegistrarBalcaoUseCase'
import { montarHoje, montarSemana, adicionarDinheiroHoje, validarData } from './application/queries/balcao'
import { carregarBalcao } from './infrastructure/PrismaBalcaoRepository'
import { ForbiddenError, ValidationError } from '@/shared/errors/domain-errors'
const balcao = new RegistrarBalcaoUseCase(new PrismaAgendaCommandsFactoryImpl())
export const registrarBalcao = (ctx:TenantRequestContext, id:string, action:'chegada'|'iniciar', operationId:string) => balcao.execute(agendaActor(ctx),id,action,operationId)
export async function rotinaHoje(ctx:TenantRequestContext, data:string|null) {
 await identidade.authorizeActiveSession(ctx)
 const now = new Date(), { dados, inicio } = await carregarBalcao(ctx,data,2,now)
 return adicionarDinheiroHoje(montarHoje(dados,inicio,now,ctx.role),ctx.role,() => dinheiroRotinaHoje(ctx,inicio,dados.salon.timeZone))
}
export async function ocupacaoSemana(ctx:TenantRequestContext, inicio:string|null) {
 await identidade.authorizeActiveSession(ctx)
 if (ctx.role==='profissional') throw new ForbiddenError()
 if (!inicio) throw new (await import('@/shared/errors/domain-errors')).ValidationError('inicio obrigatorio')
 const { dados } = await carregarBalcao(ctx,inicio,7,new Date())
 return montarSemana(dados,inicio)
}
export async function ocupacaoFinanceira(ctx:TenantRequestContext,inicio:string,fim:string){
 requireRole(ctx,['gestor']);await identidade.authorizeActiveSession(ctx)
 const dias=Math.floor((Date.parse(fim+'T00:00:00Z')-Date.parse(inicio+'T00:00:00Z'))/86400000)+1
 if(!Number.isInteger(dias)||dias<1||dias>366)throw new (await import('@/shared/errors/domain-errors')).ValidationError('Período inválido')
 const {dados}=await carregarBalcao(ctx,inicio,dias,new Date())
 return metricasOcupacao(dados,inicio,fim)
}
import { DesfazerNoShowUseCase } from './application/use-cases/DesfazerNoShowUseCase'
import { buscarClientesProfissional } from './infrastructure/PrismaProfessionalCustomers'
const desfazerFalta = new DesfazerNoShowUseCase(new PrismaAgendaCommandsFactoryImpl())
export const desfazerNoShow = (ctx:TenantRequestContext,id:string,operationId:string) => desfazerFalta.execute(agendaActor(ctx),id,operationId)
export async function clientesProfissional(ctx:TenantRequestContext,q:string) { await identidade.authorizeActiveSession(ctx); return buscarClientesProfissional(ctx,q) }

import { disponibilidadeV3 } from './infrastructure/PrismaDisponibilidadeV3'
import { resumoBot } from './infrastructure/PrismaBotResumo'
export const resumoReservaBot=(actor:AgendaActor,id:string)=>resumoBot(actor,id)
import { resolverLinkReservaCurta } from './infrastructure/PrismaLinkReservaCurta'
export const destinoReservaCurta=(codigo:string)=>resolverLinkReservaCurta(codigo)
import { sugestaoRetorno } from './infrastructure/PrismaSugestaoRetorno'
export const sugestaoRetornoCliente = (ctx:TenantRequestContext,clienteId:string,profissionalId:string) => sugestaoRetorno(ctx,clienteId,profissionalId)
export const disponibilidadePublicaV3 = (query:URLSearchParams) => disponibilidadeV3({slug:query.get('slug') ?? '',servicoId:query.get('servicoId') ?? '',adicionais:query.get('adicionais')?.split(',').filter(Boolean) ?? [],profissionalId:query.get('profissionalId') ?? undefined,data:query.get('data') ?? undefined,mes:query.get('mes') ?? undefined,ofertaToken:query.get('ofertaToken')??undefined})
import { carregarDetalheReserva } from './infrastructure/PrismaMinhaReserva'
import { ampliarResumo, detalheAutorizado, ofertarHorarios } from './application/queries/minha-reserva-v3'
const detalheReserva = (actor:AgendaActor,id:string) => detalheAutorizado(actor,id,()=>carregarDetalheReserva(actor.salonId,id))
export async function resumoMinhaReserva(actor:AgendaActor,id:string) { const [summary,detalhe]=await Promise.all([publicBookingSummary(actor,id),detalheReserva(actor,id)]);return ampliarResumo(summary,detalhe) }
export async function ofertasCancelamento(actor:AgendaActor,id:string) {
 const a=await detalheReserva(actor,id)
 return ofertarHorarios(a,data=>disponibilidadeV3({slug:a.salon.slug,servicoId:a.servicoId,profissionalId:a.profissionalId,adicionais:a.adicionais.map(x=>x.adicional.id),data}),new Date())
}
export async function cancelarPeloLink(actor:AgendaActor,id:string,motivo:unknown,operationId:string) {
 if(motivo!==undefined && (typeof motivo!=='string'||motivo.length>1000)) throw new (await import('@/shared/errors/domain-errors')).ValidationError('Motivo inválido')
 const result=await agenda.change(actor,'cancelar',{agendamentoId:id,...(typeof motivo==='string'?{motivo}: {})},operationId)
 return {status:result.status}
}

import { ConfirmarReservaUseCase } from './application/use-cases/ConfirmarReservaUseCase'
const confirmarReservaUC=new ConfirmarReservaUseCase(new PrismaAgendaCommandsFactoryImpl())
export const confirmarReserva=(actor:AgendaActor,id:string,operationId:string)=>confirmarReservaUC.execute(actor,id,operationId)

import { EntrarListaEsperaUseCase, ProcessarVagaListaEsperaUseCase, LiberarOfertaEsperaUseCase } from './application/use-cases/ListaEsperaUseCases'
import { PrismaListaEspera } from './infrastructure/PrismaListaEspera'
const esperaRepo=new PrismaListaEspera(),entrarEspera=new EntrarListaEsperaUseCase(esperaRepo),processarEspera=new ProcessarVagaListaEsperaUseCase(esperaRepo)
export const entrarListaEspera=(salonId:string,input:unknown)=>entrarEspera.execute(salonId,input)
export const processarListaEspera=(salonId:string)=>processarEspera.execute(salonId)
export async function listarListaEspera(ctx:TenantRequestContext,data:string){await identidade.authorizeActiveSession(ctx);if(ctx.role==='profissional') throw new ForbiddenError();validarData(data);return esperaRepo.listar(ctx.salonId,data)}

export async function recusarOfertaEspera(slug:string,token:unknown){
 if(typeof token!=='string'||!token) throw new ValidationError('Informe ofertaToken')
 const salonId=await resolvePublicSalon(slug)
 await new LiberarOfertaEsperaUseCase(esperaRepo).execute(salonId,undefined,token)
 await processarEspera.execute(salonId)
 return {ok:true}
}
export async function liberarOfertaEspera(ctx:TenantRequestContext,id:string){
 requireRole(ctx,['gestor','recepcionista']);await identidade.authorizeActiveSession(ctx)
 await new LiberarOfertaEsperaUseCase(esperaRepo).execute(ctx.salonId,id)
 await processarEspera.execute(ctx.salonId)
 return {ok:true}
}
