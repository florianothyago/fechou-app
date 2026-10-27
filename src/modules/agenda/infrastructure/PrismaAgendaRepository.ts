import { db } from '@/lib/db'
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation'
import { PrismaOperationRunner } from '@/shared/events/transactional-outbox'
import { type PrismaClient } from '@prisma/client'
import type { AgendaTx } from '../application/ports/AgendaTx'
import type {
  AgendaActor,
  AgendaBlockCommand,
  AgendaChangeInput,
  AgendaCreateInput,
  IAgendaRepository,
} from '../application/ports/IAgendaRepository'
import { AgendaUseCases } from '../application/use-cases/AgendaUseCases'
import { PrismaAgendaTx } from './PrismaAgendaTx'

export class PrismaAgendaRepository implements IAgendaRepository {
  constructor(private readonly client: PrismaClient = db) {}

  forActor(actor: AgendaActor): IDurableOperation<AgendaTx> {
    if (!actor.salonId) {
      throw new Error('salonId obrigatorio')
    }
    return new PrismaOperationRunner(this.client, tx => new PrismaAgendaTx(tx, actor))
  }

  private app(): AgendaUseCases {
    return new AgendaUseCases(this, { forActor: this.forActor.bind(this) })
  }

  async create(actor: AgendaActor, input: AgendaCreateInput, id: string) {
    return this.app().create(actor, input, id)
  }

  async change(
    actor: AgendaActor,
    action: 'reagendar' | 'cancelar' | 'no-show' | 'adicional',
    input: AgendaChangeInput,
    id: string,
  ) {
    return this.app().change(actor, action, input, id)
  }

  async block(actor: AgendaActor, input: AgendaBlockCommand, id: string) {
    return this.app().block(actor, input, id)
  }

  async unblock(actor: AgendaActor, id: string, op: string) {
    return this.app().unblock(actor, id, op)
  }
}
