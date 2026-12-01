import { randomUUID } from 'node:crypto'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import type { CommunicationBacklogDiagnosis } from '../ports/IComunicacaoRepository'

export interface CommunicationWorkerPorts {
  listSalonIds(): Promise<string[]>
  process(
    ctx: TenantRequestContext,
    limit: number,
  ): Promise<{ processados: number; enviados: number; falhas: number }>
  diagnose?(ctx: TenantRequestContext): Promise<CommunicationBacklogDiagnosis>
}

export interface CommunicationWorkerResult {
  correlationId: string
  durationMs: number
  tenants: number
  processados: number
  enviados: number
  falhas: number
  tenantErrors: number
  backlogSummary?: {
    pendingEventsCount: number
    expiredEventLeasesCount: number
    dueWebhookMessagesCount: number
    expiredMessageLeasesCount: number
    uncertainMessagesCount: number
    retryableFailedMessagesCount: number
    blockedMessagesCount: number
    oldestPendingEventAgeMs: number | null
  }
}

export interface SanitizedWorkerLogEvent {
  readonly event:
    | 'communication_worker_cycle_completed'
    | 'communication_worker_tenant_batch'
    | 'communication_worker_tenant_error'
    | 'communication_worker_cycle_error'
    | 'communication_worker_readiness'
  readonly correlationId: string
  readonly timestamp: string
  readonly salonId?: string
  readonly durationMs?: number
  readonly status?: string
  readonly processados?: number
  readonly enviados?: number
  readonly falhas?: number
  readonly tenantErrors?: number
  readonly errorCode?: string
  readonly backlog?: CommunicationWorkerResult['backlogSummary']
}

const FORBIDDEN_LOG_KEYS = new Set([
  'salonId',
  'senha',
  'password',
  'jwt',
  'token',
  'accessToken',
  'grant',
  'secret',
  'webhookSecret',
  'telefone',
  'telefoneDestino',
  'phone',
  'conteudo',
  'content',
  'waMeUrl',
])

/**
 * Formata um evento de log estruturado removendo qualquer chave sensível ou corpo de mensagem.
 */
export function formatSanitizedWorkerLog(entry: SanitizedWorkerLogEvent): string {
  const safe: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(entry)) {
    if (FORBIDDEN_LOG_KEYS.has(key) || value === undefined) continue
    safe[key] = value
  }
  return JSON.stringify(safe)
}

export async function processAvailableCommunications(
  ports: CommunicationWorkerPorts,
  options: {
    signal?: AbortSignal
    strictDiagnosis?: boolean
    batchSize?: number
    maxBatchesPerTenant?: number
    correlationId?: string
    clock?: () => Date
    onTenantError?: (salonId: string, correlationId: string) => void
    onLog?: (entry: SanitizedWorkerLogEvent) => void
  } = {},
): Promise<CommunicationWorkerResult> {
  const now = options.clock ?? (() => new Date())
  const startedAt = now().getTime()
  const correlationId = options.correlationId ?? `wrk-${randomUUID()}`
  const batchSize = Math.max(1, Math.min(100, options.batchSize ?? 25))
  const maxBatches = Math.max(1, Math.min(20, options.maxBatchesPerTenant ?? 4))
  const salonIds = await ports.listSalonIds()

  const result: CommunicationWorkerResult = {
    correlationId,
    durationMs: 0,
    tenants: salonIds.length,
    processados: 0,
    enviados: 0,
    falhas: 0,
    tenantErrors: 0,
  }

  const aggBacklog = {
    pendingEventsCount: 0,
    expiredEventLeasesCount: 0,
    dueWebhookMessagesCount: 0,
    expiredMessageLeasesCount: 0,
    uncertainMessagesCount: 0,
    retryableFailedMessagesCount: 0,
    blockedMessagesCount: 0,
    oldestPendingEventAgeMs: null as number | null,
  }
  let hasBacklogDiagnosis = false

  for (const salonId of salonIds) {
    if (options.signal?.aborted) break
    const ctx: TenantRequestContext = {
      salonId,
      userId: 'system:comunicacao-worker',
      role: 'gestor',
      profissionalId: null,
    }
    const tenantStart = now().getTime()
    let tenantProcessed = 0
    let tenantSent = 0
    let tenantFailed = 0

    for (let batch = 0; batch < maxBatches && !options.signal?.aborted; batch++) {
      try {
        const current = await ports.process(ctx, batchSize)
        result.processados += current.processados
        result.enviados += current.enviados
        result.falhas += current.falhas
        tenantProcessed += current.processados
        tenantSent += current.enviados
        tenantFailed += current.falhas
        if (current.processados + current.enviados + current.falhas === 0) break
      } catch (err) {
        result.tenantErrors++
        options.onTenantError?.(salonId, correlationId)
        options.onLog?.({
          event: 'communication_worker_tenant_error',
          correlationId,
          timestamp: now().toISOString(),
          salonId,
          durationMs: Math.max(0, now().getTime() - tenantStart),
          status: 'error',
          errorCode: err instanceof Error ? err.name || 'Error' : 'UnknownError',
        })
        break
      }
    }

    if (ports.diagnose && !options.signal?.aborted) {
      try {
        const diag = await ports.diagnose(ctx)
        hasBacklogDiagnosis = true
        aggBacklog.pendingEventsCount += diag.pendingEventsCount
        aggBacklog.expiredEventLeasesCount += diag.expiredEventLeasesCount
        aggBacklog.dueWebhookMessagesCount += diag.dueWebhookMessagesCount
        aggBacklog.expiredMessageLeasesCount += diag.expiredMessageLeasesCount
        aggBacklog.uncertainMessagesCount += diag.uncertainMessagesCount
        aggBacklog.retryableFailedMessagesCount += diag.retryableFailedMessagesCount
        aggBacklog.blockedMessagesCount += diag.blockedMessagesCount
        if (diag.oldestPendingEventAgeMs !== null) {
          aggBacklog.oldestPendingEventAgeMs =
            aggBacklog.oldestPendingEventAgeMs === null
              ? diag.oldestPendingEventAgeMs
              : Math.max(aggBacklog.oldestPendingEventAgeMs, diag.oldestPendingEventAgeMs)
        }
      } catch (error) {
        if (options.strictDiagnosis) throw error
        // Falha diagnóstica não interrompe a drenagem dos demais salões.
      }
    }

    if (tenantProcessed + tenantSent + tenantFailed > 0) {
      options.onLog?.({
        event: 'communication_worker_tenant_batch',
        correlationId,
        timestamp: now().toISOString(),
        salonId,
        durationMs: Math.max(0, now().getTime() - tenantStart),
        status: 'ok',
        processados: tenantProcessed,
        enviados: tenantSent,
        falhas: tenantFailed,
      })
    }
  }

  result.durationMs = Math.max(0, now().getTime() - startedAt)
  if (hasBacklogDiagnosis || options.strictDiagnosis) {
    result.backlogSummary = aggBacklog
  }

  options.onLog?.({
    event: 'communication_worker_cycle_completed',
    correlationId,
    timestamp: now().toISOString(),
    durationMs: result.durationMs,
    status: result.tenantErrors > 0 || result.falhas > 0 ? 'degraded' : 'ok',
    processados: result.processados,
    enviados: result.enviados,
    falhas: result.falhas,
    tenantErrors: result.tenantErrors,
    backlog: result.backlogSummary,
  })

  return result
}

export async function runCommunicationWorker(
  ports: CommunicationWorkerPorts,
  options: {
    intervalMs?: number
    signal?: AbortSignal
    onTenantError?: (salonId: string, correlationId: string) => void
    onCycleError?: (correlationId: string) => void
    onLog?: (entry: SanitizedWorkerLogEvent) => void
  } = {},
) {
  const interval = Math.max(1000, options.intervalMs ?? 5000)
  while (!options.signal?.aborted) {
    const correlationId = `wrk-${randomUUID()}`
    try {
      await processAvailableCommunications(ports, {
        correlationId,
        signal: options.signal,
        onTenantError: options.onTenantError,
        onLog: options.onLog,
      })
    } catch (err) {
      options.onCycleError?.(correlationId)
      options.onLog?.({
        event: 'communication_worker_cycle_error',
        correlationId,
        timestamp: new Date().toISOString(),
        status: 'error',
        errorCode: err instanceof Error ? err.name || 'Error' : 'CycleError',
      })
    }
    if (options.signal?.aborted) break
    await new Promise<void>(resolve => {
      let timer: ReturnType<typeof setTimeout>
      const finish = () => {
        clearTimeout(timer)
        options.signal?.removeEventListener('abort', finish)
        resolve()
      }
      timer = setTimeout(finish, interval)
      options.signal?.addEventListener('abort', finish, { once: true })
      if (options.signal?.aborted) finish()
    })
  }
}
