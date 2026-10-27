import { db } from '@/lib/db'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import type { IUnitOfWork } from '@/shared/application/ports/IUnitOfWork'
import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { Prisma } from '@prisma/client'
import type {
  ComunicacaoTx,
  IBookingLinkBuilder,
  IEventClaims,
} from '../application/ports/ComunicacaoTx'
import type {
  ClaimedMessage,
  CommunicationInput,
  EventClaim,
  GatewayResult,
  IComunicacaoRepository,
  MessageClaim,
} from '../application/ports/IComunicacaoRepository'
import {
  buildMessageCompletion,
  claimMessageOnTx,
  emitRemindersWithRunner,
  planHookOnTx,
  prepareCommunicationWithRunner,
} from '../application/use-cases/ComunicacaoUseCases'
import {
  CONSUMER_ID,
  LocalBookingLinkBuilder,
  PrismaComunicacaoTx,
} from './PrismaComunicacaoTx'

const lease = (now: Date) => new Date(now.getTime() + 30000)

export class PrismaComunicacaoRepository implements IComunicacaoRepository, IEventClaims {
  readonly bookingLinkBuilder: IBookingLinkBuilder = new LocalBookingLinkBuilder()

  forSalon(salonId: string): IDurableOperation<ComunicacaoTx> & IUnitOfWork<ComunicacaoTx> {
    if (!salonId) throw new Error('salonId obrigatorio')
    return new PrismaOperationRunner(db, tx => new PrismaComunicacaoTx(tx, salonId))
  }

  async claimEvent(salonId: string, owner: string, now: Date): Promise<EventClaim | null> {
    return withSerializableTx(db, async tx => {
      const [row] = await tx.$queryRaw<Array<{ eventId: string }>>(Prisma.sql`
        SELECT e.event_id AS "eventId" FROM domain_event_outbox e
        LEFT JOIN outbox_consumptions c ON c.event_id=e.event_id AND c.salon_id=e.salon_id AND c.consumer_id=${CONSUMER_ID}
        WHERE e.salon_id=${salonId} AND (c.event_id IS NULL OR (c.status='PROCESSANDO' AND c.lease_until<=${now} AND c.attempts<5))
        ORDER BY e.created_at,e.event_id FOR UPDATE OF e SKIP LOCKED LIMIT 1`)
      if (!row) return null
      const event = await tx.domainEventOutbox.findFirstOrThrow({
        where: { salonId, eventId: row.eventId },
      })
      const key = { salonId, consumerId: CONSUMER_ID, eventId: row.eventId }
      await tx.outboxConsumption.upsert({
        where: { salonId_consumerId_eventId: key },
        create: { ...key, leaseOwner: owner, leaseUntil: lease(now) },
        update: {
          leaseOwner: owner,
          leaseUntil: lease(now),
          attempts: { increment: 1 },
        },
      })
      return { ...event, leaseOwner: owner }
    })
  }

  async failEvent(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void> {
    await withSerializableTx(db, async tx => {
      await tx.outboxConsumption.updateMany({
        where: {
          salonId,
          consumerId: CONSUMER_ID,
          eventId: claim.eventId,
          leaseOwner: claim.leaseOwner,
          status: 'PROCESSANDO',
        },
        data: { reason, leaseUntil: new Date(now.getTime() + 60000) },
      })
    })
  }

  async failClaim(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void> {
    return this.failEvent(salonId, claim, reason, now)
  }

  async planHook(salonId: string, claim: EventClaim, now: Date) {
    return this.forSalon(salonId).run(tx =>
      planHookOnTx(tx, salonId, claim, now, this.bookingLinkBuilder),
    )
  }

  async claimMessage(salonId: string, owner: string, now: Date): Promise<MessageClaim | null> {
    return this.forSalon(salonId).run(tx => claimMessageOnTx(tx, owner, now))
  }

  async completeMessage(
    salonId: string,
    message: ClaimedMessage,
    result: GatewayResult,
    now: Date,
  ): Promise<boolean> {
    return this.forSalon(salonId).run(tx =>
      tx.finishMessage(
        { id: message.id, owner: message.leaseOwner ?? '', now },
        buildMessageCompletion(message, result, now),
      ),
    )
  }

  async prepare(
    ctx: TenantRequestContext,
    input: CommunicationInput,
    key: string,
    now: Date,
  ) {
    return prepareCommunicationWithRunner(
      { forSalon: this.forSalon.bind(this) },
      ctx,
      input,
      key,
      now,
    )
  }

  list(ctx: TenantRequestContext) {
    return db.mensagemDisparo.findMany({
      where: { salonId: ctx.salonId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  }

  campaigns(ctx: TenantRequestContext) {
    return db.campanhaComunicacao.findMany({
      where: { salonId: ctx.salonId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  async reminders(ctx: TenantRequestContext, key: string, now: Date) {
    return emitRemindersWithRunner({ forSalon: this.forSalon.bind(this) }, ctx, key, now)
  }
}
