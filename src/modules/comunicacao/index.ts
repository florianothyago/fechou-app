import {
  buildMessageCompletion,
  claimMessageOnTx,
  ComunicacaoUseCases,
  emitRemindersWithRunner,
  evaluateEligibility,
  planHookOnTx,
  prepareCommunicationWithRunner,
} from './application/use-cases/ComunicacaoUseCases'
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
  ComunicacaoUseCases,
  emitRemindersWithRunner,
  evaluateEligibility,
  planHookOnTx,
  prepareCommunicationWithRunner,
}
export type * from './application/ports/ComunicacaoTx'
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
