import { db } from '@/shared/db/client'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { ValidationError } from '@/shared/errors/domain-errors'

// Only event types currently produced by the transactional outbox and present in the live contract.
const tipos: Readonly<Record<string, string>> = {
  'agendamento.criado': 'agendamento.criado',
  'agendamento.alterado': 'agendamento.alterado',
  'atendimento.concluido': 'atendimento.concluido',
}

type Cursor = { eventId: string; createdAt: Date }
const pauseMs = 2000
const heartbeatMs = 25000

export async function abrirCanalAoVivo(ctx: TenantRequestContext, lastId: string | null, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  let cursor: Cursor | null = lastId
    ? await db.domainEventOutbox.findFirst({ where: { salonId: ctx.salonId, eventId: lastId }, select: { eventId: true, createdAt: true } })
    : await db.domainEventOutbox.findFirst({ where: { salonId: ctx.salonId }, orderBy: [{ createdAt: 'desc' }, { eventId: 'desc' }], select: { eventId: true, createdAt: true } })
  if (lastId && !cursor) throw new ValidationError('Cursor de eventos inválido')

  const encoder = new TextEncoder()
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let ping: ReturnType<typeof setInterval> | undefined
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined
  const stop = () => {
    if (stopped) return
    stopped = true
    if (timer) clearTimeout(timer)
    if (ping) clearInterval(ping)
    signal.removeEventListener('abort', stop)
    controllerRef?.close()
  }
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller
      if (signal.aborted) { stop(); return }
      signal.addEventListener('abort', stop, { once: true })
      ping = setInterval(() => { if (!stopped) controller.enqueue(encoder.encode(': ping\n\n')) }, heartbeatMs)
      const poll = async () => {
        try {
          const batch = await db.domainEventOutbox.findMany({
            where: {
              salonId: ctx.salonId,
              ...(cursor ? { OR: [{ createdAt: { gt: cursor.createdAt } }, { createdAt: cursor.createdAt, eventId: { gt: cursor.eventId } }] } : {}),
            },
            orderBy: [{ createdAt: 'asc' }, { eventId: 'asc' }], take: 100,
          })
          if (stopped) return
          let output = ''
          for (const event of batch) {
            cursor = { eventId: event.eventId, createdAt: event.createdAt }
            if (!Object.hasOwn(tipos, event.eventType)) continue
            const tipo = tipos[event.eventType]
            if (ctx.role === 'recepcionista' && /^(caixa|despesa|repasse)\./.test(tipo)) continue
            if (ctx.role === 'profissional') {
              const payload = event.payload
              if (event.aggregateType !== 'Agendamento' || !payload || typeof payload !== 'object' || Array.isArray(payload) || payload.profissionalId !== ctx.profissionalId) continue
            }
            const data = { id: event.eventId, tipo, recurso: event.aggregateType, recursoId: event.aggregateId, ocorridoEm: event.occurredAt.toISOString() }
            output += `id: ${event.eventId}\ndata: ${JSON.stringify(data)}\n\n`
          }
          if (output) controller.enqueue(encoder.encode(output))
          timer = setTimeout(poll, batch.length === 100 ? 0 : pauseMs)
        } catch (error) {
          if (!stopped) {
            stopped = true
            if (ping) clearInterval(ping)
            signal.removeEventListener('abort', stop)
            controller.error(error)
          }
        }
      }
      void poll()
    },
    cancel() { stop() },
  })
}
