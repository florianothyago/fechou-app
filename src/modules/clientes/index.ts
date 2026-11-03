import {ClientesUseCases, buildCustomerHistoryResult} from './application/use-cases/ClientesUseCases'
import {PrismaClientesRepository} from './infrastructure/PrismaClientesRepository'
export const clientes=new ClientesUseCases(new PrismaClientesRepository())
export {buildCustomerHistoryResult}
export {retention} from './domain/RetentionPolicy'
export {brazilPhone,normalizePhone} from './domain/PhoneNormalizer'
export type {
 ClienteTx,
 CustomerHistorySnapshot,
 CustomerWrite,
 ICustomerHistoryRead,
} from './application/ports/IClientesRepository'
import { PrismaPerfilPublico, perfilTokens } from './infrastructure/PrismaPerfilPublico'
import { PerfilPublicoUseCases } from './application/perfil-publico'
const perfilRepo=new PrismaPerfilPublico(), perfilPublico=new PerfilPublicoUseCases(perfilRepo,perfilTokens)
export const salaoPublico=(slug:string)=>perfilRepo.salonId(slug)
export const iniciarVerificacao=(salonId:string,telefone:unknown)=>perfilPublico.iniciar(salonId,telefone)
export const confirmarVerificacao=(salonId:string,telefone:unknown,codigo:unknown)=>perfilPublico.confirmar(salonId,telefone,codigo)
export const completarPerfil=(salonId:string,token:string,input:unknown)=>perfilPublico.completar(salonId,token,input)
export const criarLinkPessoal=(salonId:string,clienteId:string,agendamentoId:string)=>perfilPublico.criarLink(salonId,clienteId,agendamentoId)
export const resolverLinkPessoal=(token:string)=>perfilPublico.resolverLink(token)
import { PrismaFichaV3 } from './infrastructure/PrismaFichaV3'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
const fichaRepo=new PrismaFichaV3()
export const clientesV3={origens:(ctx:TenantRequestContext)=>fichaRepo.origens(ctx),listar:(ctx:TenantRequestContext,q:URLSearchParams)=>fichaRepo.listar(ctx,q),ficha:(ctx:TenantRequestContext,id:string)=>fichaRepo.ficha(ctx,id),atualizar:(ctx:TenantRequestContext,id:string,input:unknown)=>fichaRepo.atualizar(ctx,id,input),cuidado:(ctx:TenantRequestContext,id:string,input:unknown)=>fichaRepo.cuidado(ctx,id,input),removerCuidados:(ctx:TenantRequestContext,id:string)=>fichaRepo.cuidado(ctx,id,null,true)}
