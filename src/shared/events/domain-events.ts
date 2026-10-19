export type DomainEventName =
  | 'agendamento.criado'
  | 'agendamento.lembrete'
  | 'agendamento.alterado'
  | 'atendimento.concluido'

export interface AgendamentoCriadoPayload {
  salonId: string
  agendamentoId: string
  clienteId: string
  profissionalId: string
  servicoId: string
  dataHoraIso: string
  valorEstimado: number
}

export interface AgendamentoLembretePayload {
  salonId: string
  agendamentoId: string
  clienteId: string
  profissionalId: string
  dataHoraIso: string
}

export interface AgendamentoAlteradoPayload {
  salonId: string
  agendamentoId: string
  clienteId: string
  profissionalId: string
  motivo: 'reagendado' | 'cancelado'
  novaDataHoraIso?: string
}

export interface AtendimentoConcluidoPayload {
  salonId: string
  agendamentoId: string
  clienteId: string
  profissionalId: string
  valorTotal: number
  valorGorjeta: number
  formaPagamento: string
}

export interface DomainEventMap {
  'agendamento.criado': AgendamentoCriadoPayload
  'agendamento.lembrete': AgendamentoLembretePayload
  'agendamento.alterado': AgendamentoAlteradoPayload
  'atendimento.concluido': AtendimentoConcluidoPayload
}

export type DomainEventHandler<K extends DomainEventName> = (
  payload: DomainEventMap[K],
) => Promise<void> | void

export class InProcessDomainEventBus {
  private readonly handlers = new Map<DomainEventName, Set<DomainEventHandler<any>>>()

  public subscribe<K extends DomainEventName>(
    eventName: K,
    handler: DomainEventHandler<K>,
  ): () => void {
    const existing = this.handlers.get(eventName) ?? new Set()
    existing.add(handler)
    this.handlers.set(eventName, existing)
    return () => {
      existing.delete(handler)
    }
  }

  public async publish<K extends DomainEventName>(
    eventName: K,
    payload: DomainEventMap[K],
  ): Promise<{ delivered: number; errors: unknown[] }> {
    const subscribers = Array.from(this.handlers.get(eventName) ?? [])
    let delivered = 0
    const errors: unknown[] = []

    // Clona superficialmente o payload para impedir mutação acidental entre listeners
    const frozenPayload = Object.freeze({ ...payload })

    for (const handler of subscribers) {
      try {
        await handler(frozenPayload)
        delivered += 1
      } catch (err) {
        errors.push(err)
      }
    }

    return { delivered, errors }
  }

  public clearAll(): void {
    this.handlers.clear()
  }
}

export const domainEventBus = new InProcessDomainEventBus()
