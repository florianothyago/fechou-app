import type { TenantRequestContext } from '@/shared/http/tenant-context';
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation';
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork';
import type { ComunicacaoTx, IBookingLinkBuilder } from './ComunicacaoTx';
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue | undefined }
export interface EventClaim { eventId: string; aggregateId: string; eventType: string; payload: JsonValue; occurredAt: Date; leaseOwner: string }
export interface MessageRecord { variaveis?:unknown; id: string; salonId: string; status: string; enviadoEm: Date | null; clienteId: string; createdAt: Date; agendamentoId: string | null; campanhaId: string | null; tipo: string; canal: string; telefoneDestino: string; conteudo: string; waMeUrl: string; leaseOwner: string | null; leaseUntil: Date | null; nextAttemptAt: Date | null; attempts: number; resultadoIncerto: boolean; motivoStatus: string | null; erroDetalhe: string | null; chaveIdempotencia: string }
export interface ClaimedMessage extends MessageRecord { webhookUrl: string; webhookSecret: string | null; entrega?:Record<string,unknown>; skip?: false }
export type MessageClaim = { skip: true } | ClaimedMessage
export interface CommunicationInput { tipo: string; conteudo: string; nome?: string; clienteId?: string; clienteIds?: string[] }
export interface PreparedCommunication { campanhaId: string | null; links: { id: string; clienteId: string; nome: string; waMeUrl: string; status: string; motivoStatus: string | null }[]; bloqueados: number }
export interface CampaignRecord { id: string; salonId: string; nome: string; createdAt: Date; conteudo: string }
export interface GatewayResult { ok: boolean; error?: string; uncertain?: boolean; simulated?: boolean; providerMessageId?: string }
export interface MessagingGateway { send(input: { url: string; secret: string | null; key: string; payload: Record<string, unknown> }): Promise<GatewayResult> }
export interface CommunicationBacklogRawMetrics {
 readonly pendingEventsCount: number
 readonly oldestPendingEventAgeMs: number | null
 readonly expiredEventLeasesCount: number
 readonly dueWebhookMessagesCount: number
 readonly expiredMessageLeasesCount: number
 readonly uncertainMessagesCount: number
 readonly retryableFailedMessagesCount: number
 readonly blockedMessagesCount: number
}
export type WorkerOperationalStatus = 'idle' | 'ready' | 'backlog_stalled' | 'provider_disabled' | 'attention_uncertain'
export interface CommunicationBacklogDiagnosis extends CommunicationBacklogRawMetrics {
 readonly salonId: string
 readonly deliveryEnabled: boolean
 readonly operationalStatus: WorkerOperationalStatus
 readonly evaluatedAtIso: string
}
export interface IComunicacaoRepository {
 forSalon?(salonId: string): IDurableOperation<ComunicacaoTx> & IUnitOfWork<ComunicacaoTx>
 bookingLinkBuilder?: IBookingLinkBuilder
 claimEvent(salonId: string, owner: string, now: Date): Promise<EventClaim | null>
 failEvent?(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void>
 planHook(salonId: string, claim: EventClaim, now: Date): Promise<{ skipped: boolean; reason: string | null }>
 failClaim(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void>
 claimMessage(salonId: string, owner: string, now: Date): Promise<MessageClaim | null>
 completeMessage(salonId: string, message: ClaimedMessage, result: GatewayResult, now: Date): Promise<boolean>
 prepare(ctx: TenantRequestContext, input: CommunicationInput, key: string, now: Date): Promise<PreparedCommunication>
 list(ctx: TenantRequestContext): Promise<MessageRecord[]>
 campaigns(ctx: TenantRequestContext): Promise<CampaignRecord[]>
 reminders(ctx: TenantRequestContext, key: string, now: Date): Promise<{ emitidos: number }>
 backlogMetrics?(salonId: string, now: Date): Promise<CommunicationBacklogRawMetrics>
}
