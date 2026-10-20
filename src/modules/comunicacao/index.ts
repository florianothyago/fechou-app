import {ComunicacaoUseCases} from './application/use-cases/ComunicacaoUseCases'
import {PrismaComunicacaoRepository} from './infrastructure/PrismaComunicacaoRepository'
import {HttpWebhookMessagingGateway} from './infrastructure/HttpWebhookMessagingGateway'
import type {MessagingGateway} from './application/ports/IComunicacaoRepository'
export function createCommunicationService(gateway:MessagingGateway,clock?:()=>Date){return new ComunicacaoUseCases(new PrismaComunicacaoRepository(),gateway,clock)}
export const comunicacao=createCommunicationService(new HttpWebhookMessagingGateway())
