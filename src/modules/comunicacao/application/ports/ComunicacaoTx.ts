import type { ActiveIdentitySnapshot } from '@/modules/identidade'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import type { EventClaim, JsonValue, MessageRecord } from './IComunicacaoRepository'

export interface CommunicationSalon {
 timeZone?:string|null
  id: string
  nome: string
  slug: string
  cicloRetornoPadraoDias: number
  cooldownPromoDias: number
  webhookUrl: string | null
  webhookSecret: string | null
}

export interface CommunicationCustomer {
 optOutEmail?:boolean
 email?:string|null
  id: string
  salonId: string
  nome: string
  telefone: string
  ativo: boolean
  optOutComunicacao: boolean
}

export interface EligibilitySnapshot {
  customer: CommunicationCustomer
  salon: CommunicationSalon
  appointments: { dataHora: Date; status: string }[]
  lastPromotionSentAt: Date | null
}

export interface HookBooking {
  id: string
  salonId: string
  clienteId: string
  profissionalId: string
  publicActorId: string | null
  status: string
  dataHora: Date
  cliente: CommunicationCustomer
  profissional: { salonId: string }
  servico: { salonId: string; nome: string }
  salon: CommunicationSalon
}

export interface PlannedMessage {
  variaveis?:Record<string,string>
  clienteId: string
  agendamentoId: string | null
  campanhaId: string | null
  tipo: string
  canal: 'WEBHOOK' | 'WHATSAPP_LINK' | 'EMAIL'
  emailDestino?:string|null
  telefoneDestino: string
  conteudo: string
  waMeUrl: string
  status: 'PENDENTE' | 'BLOQUEADO_REGRA'
  motivoStatus: string | null
  chaveIdempotencia: string
  nextAttemptAt: Date
}

export interface MessageLease {
  id: string
  owner: string
  now: Date
}

export interface MessageCompletion {
  status: 'ENVIADO' | 'FALHOU' | 'PREPARADA_TESTE'
  providerMessageId?: string
  erroDetalhe: string | null
  resultadoIncerto: boolean
  enviadoEm: Date | null
  nextAttemptAt: Date | null
}

export interface ReminderCandidate {
  id: string
  clienteId: string
  profissionalId: string
  dataHora: Date
  createdAt: Date
  latestSourceEventId: string | null
}

export interface DeliveryAppointmentSnapshot {
  id: string
  clienteId: string
  status: string
  dataHora: Date
  sourceEvent: {
    eventType: string
    payload: JsonValue
    occurredAt: Date
  } | null
}

export interface ComunicacaoTx {
 contextoWhatsApp?(tipo:string,telefone:string):Promise<{ativa:boolean;ultimaEntrada:Date|null;modelo:{nome:string;idioma:string;variaveis:string[];aprovado:boolean}|null}>
 gravarMetadadosWhatsApp?(id:string,valor:{categoria:string;modelo:{nome:string;idioma:string;variaveis:string[]}|null}):Promise<void>
 criarLinkRetorno?(clienteId:string,agendamentoId:string,slug:string,now:Date):Promise<string>
 ofertaEspera?(id:string,now:Date):Promise<{clienteId:string;telefone:string;nome:string;inicio:string;link:string;salonNome:string}|null>
 modelo?(tipo:string,canal:string):Promise<{texto:string;ativo:boolean}|null>
  activeIdentity?(userId: string): Promise<ActiveIdentitySnapshot | null>
  heldEvent(claim: EventClaim, now: Date): Promise<boolean>
  bookingForHook(id: string): Promise<HookBooking | null>
  deliveryAppointment?(
    agendamentoId: string,
    sourceEventId: string | null,
  ): Promise<DeliveryAppointmentSnapshot | null>
  eligibility(clienteId: string): Promise<EligibilitySnapshot | null>
  upsertHook(value: PlannedMessage): Promise<void>
  completeEvent(claim: EventClaim, reason: string | null, now: Date): Promise<boolean>
  nextDueMessageForUpdate(now: Date): Promise<MessageRecord | { skip: true } | null>
  lockCustomer(clienteId: string): Promise<void>
  promotionInFlight(
    clienteId: string,
    exceptMessageId: string,
    now: Date,
  ): Promise<boolean>
  blockMessage(id: string, reason: string): Promise<void>
  useWhatsAppLink(id: string): Promise<void>
  acquireMessage(id: string, owner: string, until: Date): Promise<MessageRecord>
  finishMessage(lease: MessageLease, value: MessageCompletion): Promise<boolean>
  salon(): Promise<CommunicationSalon | null>
  customers(ids: readonly string[] | null): Promise<CommunicationCustomer[]>
  createCampaign(nome: string, conteudo: string): Promise<{ id: string }>
  createMessage(value: PlannedMessage): Promise<MessageRecord>
  reminderCandidates(
    startExclusive: Date,
    endInclusive: Date,
  ): Promise<ReminderCandidate[]>
  hasReminderOccurrence(
    agendamentoId: string,
    sourceOccurrenceId: string,
  ): Promise<boolean>
}

export interface IEventClaims {
  claimEvent(salonId: string, owner: string, now: Date): Promise<EventClaim | null>
  failEvent(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void>
}

export interface IBookingLinkBuilder {
  build(input: {
    actorId: string
    salonId: string
    bookingId: string
    slug: string
  }): Promise<string>
}

export interface IComunicacaoCommandsFactory {
  forSalon(salonId: string): IDurableOperation<ComunicacaoTx> & IUnitOfWork<ComunicacaoTx>
}
