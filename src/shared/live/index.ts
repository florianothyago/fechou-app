import { encerramentoServidor } from '@/shared/runtime/shutdown'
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

type MotivoFechamento = 'client_abort' | 'client_cancel' | 'slow_consumer' | 'shutdown' | 'session_revoked' | 'query_error'

export function abrirCanalAoVivo(
  ctx: TenantRequestContext,
  lastId: string | null,
  signal: AbortSignal,
  session: SessionPayload,
  shutdown = encerramentoServidor,
): ReadableStream<Uint8Array> {
  const startedAt = new Date()
  const encoder = new TextEncoder()
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let ping: ReturnType<typeof setInterval> | undefined
  let controller: ReadableStreamDefaultController<Uint8Array>
  const stop = (reason: MotivoFechamento) => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    clearInterval(ping)
    signal.removeEventListener('abort', onAbort)
    shutdown.retirarStream(onShutdown)
    console.info({ event: 'sse_closed', reason })
    if (reason === 'client_cancel') return
    if (reason === 'slow_consumer' || (reason === 'shutdown' && controller.desiredSize === 0)) {
      controller.error(new Error('Fila SSE não consumida'))
      return
    }
    controller.close()
  }
  const onAbort = () => stop('client_abort')
  const onShutdown = () => stop('shutdown')
  const enqueue = (text: string) => {
    if (stopped) return
    if ((controller.desiredSize ?? 0) <= 0) {
      stop('slow_consumer')
      return
    }
    controller.enqueue(encoder.encode(text))
  }

  const begin = async () => {
    const anchor: Cursor | null = lastId
      ? await db.domainEventOutbox.findFirst({ where: { salonId: ctx.salonId, eventId: lastId }, select: { eventId: true, createdAt: true } })
      : null
    if (stopped) return
    let highWater = anchor?.createdAt ?? startedAt
    // Repassa a janela anterior para cobrir commits que ficaram visíveis fora de ordem.
    const floor = new Date(highWater.getTime() - overlapMs)
    const seen = new Set<string>(anchor ? [anchor.eventId] : [])
    const poll = async () => {
      if (stopped) return
      try {
        if (await sessaoRevogada(session)) { stop('session_revoked'); return }
        if (stopped) return
        const cutoff = new Date(Math.max(floor.getTime(), highWater.getTime() - overlapMs))
        let page: Cursor | null = null
        let batch
        while (!stopped) {
          batch = await db.domainEventOutbox.findMany({
            where: {
              salonId: ctx.salonId,
              createdAt: { gt: cutoff },
              ...(page ? { OR: [{ createdAt: { gt: page.createdAt } }, { createdAt: page.createdAt, eventId: { gt: page.eventId } }] } : {}),
            },
            orderBy: [{ createdAt: 'asc' }, { eventId: 'asc' }], take: 100,
          })
          if (stopped) return
          let output = ''
          for (const event of batch) {
            page = { eventId: event.eventId, createdAt: event.createdAt }
            if (event.createdAt > highWater) highWater = event.createdAt
            if (seen.has(event.eventId) || !Object.hasOwn(tipos, event.eventType)) continue
            const tipo = tipos[event.eventType]
            if (!eventoVisivelParaUsuario(tipo, event.aggregateType, event.payload, ctx)) continue
            seen.add(event.eventId)
            if (seen.size > seenLimit) seen.delete(seen.values().next().value!)
            const data = { id: event.eventId, tipo, recurso: event.aggregateType, recursoId: event.aggregateId, ocorridoEm: event.occurredAt.toISOString() }
            output += `id: ${event.eventId}\ndata: ${JSON.stringify(data)}\n\n`
          }
          if (output) {
            if (await sessaoRevogada(session)) { stop('session_revoked'); return }
            enqueue(output)
          }
          if (batch.length < 100) break
        }
        if (!stopped) timer = setTimeout(() => { void shutdown.acompanhar(poll()) }, pauseMs)
      } catch {
        stop('query_error')
      }
    }
    await poll()
  }

  return new ReadableStream<Uint8Array>({
    start(stream) {
      controller = stream
      if (shutdown.signal.aborted) { stop('shutdown'); return }
      if (signal.aborted) { stop('client_abort'); return }
      signal.addEventListener('abort', onAbort, { once: true })
      shutdown.registrarStream(onShutdown)
      enqueue(': conectado\n\n')
      ping = setInterval(() => enqueue(': ping\n\n'), heartbeatMs)
      void shutdown.acompanhar(begin()).catch(() => stop('query_error'))
    },
    cancel() { stop('client_cancel') },
  }, { highWaterMark: 2 })
}
