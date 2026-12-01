import {
  buildMessageCompletion,
  claimMessageOnTx,
  classifyCommunicationBacklog,
  ComunicacaoUseCases,
  emitRemindersWithRunner,
  evaluateEligibility,
  planHookOnTx,
  prepareCommunicationWithRunner,
} from './application/use-cases/ComunicacaoUseCases'
import {
  formatSanitizedWorkerLog,
  processAvailableCommunications,
  runCommunicationWorker,
} from './application/use-cases/ComunicacaoWorker'
import { PrismaComunicacaoRepository } from './infrastructure/PrismaComunicacaoRepository'
import {
  LocalBookingLinkBuilder as LocalBookingLinkBuilderImpl,
  PrismaComunicacaoCommandsFactory as PrismaComunicacaoCommandsFactoryImpl,
  PrismaComunicacaoTx as PrismaComunicacaoTxImpl,
} from './infrastructure/PrismaComunicacaoTx'
import { WhatsAppGatewayMemoria } from './infrastructure/WhatsAppGatewayMemoria'
import { HttpWebhookMessagingGateway } from './infrastructure/HttpWebhookMessagingGateway'
import { EvolutionWhatsAppGateway } from './infrastructure/EvolutionWhatsAppGateway'
import type { MessagingGateway } from './application/ports/IComunicacaoRepository'
export const PrismaComunicacaoTx = PrismaComunicacaoTxImpl
export const PrismaComunicacaoCommandsFactory = PrismaComunicacaoCommandsFactoryImpl
export const LocalBookingLinkBuilder = LocalBookingLinkBuilderImpl
export {
  buildMessageCompletion,
  claimMessageOnTx,
  classifyCommunicationBacklog,
  ComunicacaoUseCases,
  emitRemindersWithRunner,
  evaluateEligibility,
  formatSanitizedWorkerLog,
  planHookOnTx,
  prepareCommunicationWithRunner,
  processAvailableCommunications,
  runCommunicationWorker,
}
export type * from './application/ports/ComunicacaoTx'
export type * from './application/ports/IComunicacaoRepository'
export function createCommunicationService(gateway: MessagingGateway, clock?: () => Date) {
  return new ComunicacaoUseCases(
    new PrismaComunicacaoRepository(),
    gateway,
    clock,
    new PrismaComunicacaoCommandsFactoryImpl(),
    new LocalBookingLinkBuilderImpl(),
  )
}
export function criarAdaptadorEvolution(config: ConstructorParameters<typeof EvolutionWhatsAppGateway>[0]): MessagingGateway {
  return new EvolutionWhatsAppGateway(config)
}

// O piloto começa com wa.me (DEC-032). O webhook para n8n exige FECHOU_WEBHOOK_DELIVERY_ENABLED=true.
export const comunicacao = createCommunicationService(process.env.FECHOU_WEBHOOK_DELIVERY_ENABLED === 'true' ? new HttpWebhookMessagingGateway() : new WhatsAppGatewayMemoria())
import { listarModelosMeta,salvarModeloMeta } from './infrastructure/PrismaModelosMeta'
export const modelosMeta={listar:(ctx:import('@/shared/http/tenant-context').TenantRequestContext)=>listarModelosMeta(ctx),salvar:(ctx:import('@/shared/http/tenant-context').TenantRequestContext,input:unknown)=>salvarModeloMeta(ctx,input)}
import { receberWhatsapp } from './infrastructure/PrismaWhatsAppCallbacks'
export const callbacksWhatsapp=(tipo:'status'|'eco'|'entrada',body:string,timestamp:string,signature:string)=>receberWhatsapp(tipo,body,timestamp,signature)
import { servicosBot,horariosBot,criarReservaBot,lerReservaBot,alterarReservaBot,conversaBot } from './infrastructure/PrismaBotV3'
export const botV3={servicos:(r:Request)=>servicosBot(r),horarios:(r:Request)=>horariosBot(r),criar:(r:Request)=>criarReservaBot(r),ler:(r:Request,id:string)=>lerReservaBot(r,id),alterar:(r:Request,id:string,action:'reagendar'|'cancelar')=>alterarReservaBot(r,id,action),conversa:(r:Request,tel:string,action:'consultar'|'pausar'|'retomar')=>conversaBot(r,tel,action)}

import { listarNotificacoes, marcarNotificacoes } from './infrastructure/PrismaNotificacoes'
import { processarNotificacoes } from './infrastructure/PrismaNotificacoesConsumer'
export { processarNotificacoes }
export const notificacoes = { listar: listarNotificacoes, marcar: marcarNotificacoes }
import { MensagensV3 } from './application/use-cases/MensagensV3'
import { PrismaMensagensV3 } from './infrastructure/PrismaMensagensV3'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
const mensagensApp=new MensagensV3(new PrismaMensagensV3())
export const mensagensV3={fila:(ctx:TenantRequestContext,data?:string)=>mensagensApp.fila(ctx,data),aberta:(ctx:TenantRequestContext,id:string)=>mensagensApp.aberta(ctx,id),modelos:(ctx:TenantRequestContext)=>mensagensApp.modelos(ctx),salvarModelos:(ctx:TenantRequestContext,input:unknown)=>mensagensApp.salvarModelos(ctx,input),previa:(ctx:TenantRequestContext,input:unknown)=>mensagensApp.previa(ctx,input),campanha:(ctx:TenantRequestContext,input:unknown,key:string)=>mensagensApp.campanha(ctx,input,key),historico:(ctx:TenantRequestContext,q:URLSearchParams)=>mensagensApp.historico(ctx,q),direta:(ctx:TenantRequestContext,input:unknown,key:string)=>mensagensApp.direta(ctx,input,key),aniversarios:async(ctx:TenantRequestContext)=>({enfileiradas:(await mensagensApp.aniversarios(ctx.salonId,ctx)).enfileiradas})}
export const processarAniversarios=(salonId:string)=>mensagensApp.aniversarios(salonId)
import { verificarWebhookEmail } from './infrastructure/ResendWebhook'
import { registrarStatusEmail } from './infrastructure/EmailStatusRepository'
import { descadastrarEmail } from './infrastructure/EmailDescadastro'
import { DomainError } from '@/shared/errors/domain-errors'
export async function receberStatusEmail(raw:string,headers:Record<string,string>){const secret=process.env.RESEND_WEBHOOK_SECRET;if(!secret)throw new DomainError('Webhook de e-mail não configurado','EMAIL_NAO_CONFIGURADO',503);return registrarStatusEmail(verificarWebhookEmail(raw,headers,secret))}
export const solicitarDescadastroEmail=(token:string)=>descadastrarEmail(token)

import { emailOutbox } from './infrastructure/PrismaEmailOutbox'
import type { EmailGateway } from './application/use-cases/EmailV3'
export const criarFilaEmail=(gateway:EmailGateway,publicBaseUrl:string|null)=>emailOutbox(gateway,publicBaseUrl)
import { ResendEmailGateway } from './infrastructure/ResendEmailGateway'
export const criarAdaptadorResend=(config:{apiKey:string;from:string;enabled?:boolean;fetcher?:typeof fetch})=>new ResendEmailGateway(config)
