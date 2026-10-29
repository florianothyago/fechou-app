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
import { HttpWebhookMessagingGateway } from './infrastructure/HttpWebhookMessagingGateway'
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
export const comunicacao = createCommunicationService(new HttpWebhookMessagingGateway())

import { listarNotificacoes, marcarNotificacoes } from './infrastructure/PrismaNotificacoes'
import { processarNotificacoes } from './infrastructure/PrismaNotificacoesConsumer'
export { processarNotificacoes }
export const notificacoes = { listar: listarNotificacoes, marcar: marcarNotificacoes }
