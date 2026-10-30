import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { processarListaEspera } from '@/modules/agenda'
import {
  comunicacao,
  formatSanitizedWorkerLog,
  processAvailableCommunications,
  processarNotificacoes,
  runCommunicationWorker,
} from '@/modules/comunicacao'

const controller = new AbortController()
const stop = () => controller.abort()
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

const workerPorts = {
  listSalonIds: async () =>
    (await db.salon.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map(
      salon => salon.id,
    ),
  process: (ctx: import('@/shared/http/tenant-context').TenantRequestContext, limit: number) =>
    (async () => {
      await processarListaEspera(ctx.salonId)
      await processarNotificacoes(ctx.salonId, limit)
      const result = await comunicacao.process(ctx, limit)
      await processarNotificacoes(ctx.salonId, limit)
      return result
    })(),
  diagnose: (ctx: import('@/shared/http/tenant-context').TenantRequestContext) =>
    comunicacao.diagnoseBacklog(ctx),
}

try {
  if (process.argv.includes('--check')) {
    const started = Date.now()
    const correlationId = `wrk-check-${randomUUID()}`
    await db.$queryRaw`SELECT 1`
    const salonIds = await workerPorts.listSalonIds()
    const backlog = {
      pendingEventsCount: 0,
      expiredEventLeasesCount: 0,
      dueWebhookMessagesCount: 0,
      expiredMessageLeasesCount: 0,
      uncertainMessagesCount: 0,
      retryableFailedMessagesCount: 0,
      blockedMessagesCount: 0,
      oldestPendingEventAgeMs: null as number | null,
    }
    for (const salonId of salonIds) {
      const diag = await comunicacao.diagnoseBacklog({
        salonId,
        userId: 'system:comunicacao-worker',
        role: 'gestor',
        profissionalId: null,
      })
      backlog.pendingEventsCount += diag.pendingEventsCount
      backlog.expiredEventLeasesCount += diag.expiredEventLeasesCount
      backlog.dueWebhookMessagesCount += diag.dueWebhookMessagesCount
      backlog.expiredMessageLeasesCount += diag.expiredMessageLeasesCount
      backlog.uncertainMessagesCount += diag.uncertainMessagesCount
      backlog.retryableFailedMessagesCount += diag.retryableFailedMessagesCount
      backlog.blockedMessagesCount += diag.blockedMessagesCount
      if (diag.oldestPendingEventAgeMs !== null) {
        backlog.oldestPendingEventAgeMs =
          backlog.oldestPendingEventAgeMs === null
            ? diag.oldestPendingEventAgeMs
            : Math.max(backlog.oldestPendingEventAgeMs, diag.oldestPendingEventAgeMs)
      }
    }
    console.log(
      formatSanitizedWorkerLog({
        event: 'communication_worker_readiness',
        correlationId,
        timestamp: new Date().toISOString(),
        durationMs: Math.max(0, Date.now() - started),
        status: 'ready',
        backlog,
      }),
    )
    console.log(
      'communication_worker_ready; delivery remains controlled by FECHOU_WEBHOOK_DELIVERY_ENABLED',
    )
  } else if (process.argv.includes('--once')) {
    await processAvailableCommunications(workerPorts, {
      onLog: entry => console.log(formatSanitizedWorkerLog(entry)),
      onTenantError: () => console.error('communication_worker_tenant_failed'),
    })
  } else {
    await runCommunicationWorker(workerPorts, {
      intervalMs: Number(process.env.FECHOU_COMMUNICATION_WORKER_INTERVAL_MS) || 5000,
      signal: controller.signal,
      onLog: entry => console.log(formatSanitizedWorkerLog(entry)),
      onTenantError: () => console.error('communication_worker_tenant_failed'),
      onCycleError: () => console.error('communication_worker_cycle_failed'),
    })
  }
} finally {
  process.removeListener('SIGINT', stop)
  process.removeListener('SIGTERM', stop)
  await db.$disconnect()
}
