import { db } from '@/shared/db/client'
import { sessaoRevogada } from '@/shared/http/session-revocation'
import type { SessionPayload } from '@/lib/auth'
import type { TenantRequestContext } from '@/shared/http/tenant-context'

// Only event types currently produced by the transactional outbox and present in the live contract.
const tipos: Readonly<Record<string, string>> = {
  'notificacao.nova': 'notificacao.nova',
  'mensagem.status': 'mensagem.status',
  'repasse.registrado':'repasse.registrado',
  'despesa.lancada':'despesa.lancada',
  'caixa.fechado':'caixa.fechado',
  'lista-espera.vaga':'lista-espera.vaga',
  'agendamento.confirmado':'agendamento.confirmado',
  'agendamento.criado': 'agendamento.criado',
  'agendamento.alterado': 'agendamento.alterado',
  'atendimento.concluido': 'atendimento.concluido',
  'atendimento.chegada': 'atendimento.chegada',
  'atendimento.iniciado': 'atendimento.iniciado',
  'agendamento.nao-compareceu': 'agendamento.nao-compareceu',
}

type Cursor = { eventId: string; createdAt: Date }
const pauseMs = 2000
const heartbeatMs = 25000
const overlapMs = 5000
const seenLimit = 500

export function eventoVisivelParaProfissional(aggregateType: string, payload: unknown, profissionalId: string | null): boolean {
 if (aggregateType !== 'Agendamento' || !payload || typeof payload !== 'object' || Array.isArray(payload) || !profissionalId) return false
 const data = payload as Record<string, unknown>
 return data.profissionalId === profissionalId || data.profissionalIdAnterior === profissionalId
}

export function eventoVisivelParaUsuario(tipo: string, aggregateType: string, payload: unknown, ctx: TenantRequestContext): boolean {
 if (tipo === 'notificacao.nova') return aggregateType === 'NotificacaoEquipe' && !!payload && typeof payload === 'object' && !Array.isArray(payload) && (payload as Record<string, unknown>).destinatarioUsuarioId === ctx.userId
 if (ctx.role === 'recepcionista' && /^(caixa|despesa|repasse)\./.test(tipo)) return false
 if (ctx.role === 'profissional') return eventoVisivelParaProfissional(aggregateType, payload, ctx.profissionalId)
 return true
}

export async function abrirCanalAoVivo(ctx: TenantRequestContext, lastId: string | null, signal: AbortSignal, session: SessionPayload): Promise<ReadableStream<Uint8Array>> {
  const anchor: Cursor | null = lastId
    ? await db.domainEventOutbox.findFirst({ where: { salonId: ctx.salonId, eventId: lastId }, select: { eventId: true, createdAt: true } })
    : null
  const startedAt = new Date()
  let highWater = anchor?.createdAt ?? startedAt
  // Both a new connection and a resumption replay the preceding window: the page may have read
  // its data just before the stream opened, and invalidations are idempotent.
  const floor = new Date((anchor ? anchor.createdAt.getTime() : startedAt.getTime()) - overlapMs)
  const seen = new Set<string>(anchor ? [anchor.eventId] : [])
  const remember = (id: string) => {
    seen.add(id)
    if (seen.size > seenLimit) seen.delete(seen.values().next().value!)
  }

  const encoder = new TextEncoder()
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let ping: ReturnType<typeof setInterval> | undefined
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined
  const stop = (close = true) => {
    if (stopped) return
    stopped = true
    if (timer) clearTimeout(timer)
    if (ping) clearInterval(ping)
    signal.removeEventListener('abort', onAbort)
    if (close) controllerRef?.close()
  }
  const onAbort = () => stop()
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller
      if (signal.aborted) { stop(); return }
      signal.addEventListener('abort', onAbort, { once: true })
      ping = setInterval(() => { if (!stopped) controller.enqueue(encoder.encode(': ping\n\n')) }, heartbeatMs)
      const poll = async () => {
        try {
          if (await sessaoRevogada(session)) { stop(); return }
          const cutoff = new Date(Math.max(floor.getTime(), highWater.getTime() - overlapMs))
          let page: Cursor | null = null
          let output = ''
          let batch
          do {
            batch = await db.domainEventOutbox.findMany({
              where: {
                salonId: ctx.salonId,
                createdAt: { gt: cutoff },
                ...(page ? { OR: [{ createdAt: { gt: page.createdAt } }, { createdAt: page.createdAt, eventId: { gt: page.eventId } }] } : {}),
              },
              orderBy: [{ createdAt: 'asc' }, { eventId: 'asc' }], take: 100,
            })
            if (stopped) return
            for (const event of batch) {
              page = { eventId: event.eventId, createdAt: event.createdAt }
              if (event.createdAt > highWater) highWater = event.createdAt
              if (seen.has(event.eventId)) continue
              if (!Object.hasOwn(tipos, event.eventType)) continue
              const tipo = tipos[event.eventType]
              if (!eventoVisivelParaUsuario(tipo, event.aggregateType, event.payload, ctx)) continue
              remember(event.eventId)
              const data = { id: event.eventId, tipo, recurso: event.aggregateType, recursoId: event.aggregateId, ocorridoEm: event.occurredAt.toISOString() }
              output += `id: ${event.eventId}\ndata: ${JSON.stringify(data)}\n\n`
            }
            if (output) {
              if (await sessaoRevogada(session)) { stop(); return }
              if (stopped) return
              controller.enqueue(encoder.encode(output))
              output = ''
            }
          } while (batch.length === 100)
          timer = setTimeout(poll, pauseMs)
        } catch (error) {
          if (!stopped) {
            stopped = true
            if (ping) clearInterval(ping)
            signal.removeEventListener('abort', onAbort)
            controller.error(error)
          }
        }
      }
      void poll()
    },
    cancel() { stop(false) },
  })
}
