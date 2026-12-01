import { db } from '@/lib/db'
import { processarListaEspera } from '@/modules/agenda'
import {
  classifyCommunicationBacklog,
  comunicacao,
  formatSanitizedWorkerLog,
  processAvailableCommunications,
  processarNotificacoes,
  runCommunicationWorker,
} from '@/modules/comunicacao'
import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { comPrazo } from '@/shared/runtime/prazo'
import { sairJob } from './operational-job'

const controller = new AbortController()
const stop = () => controller.abort()
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

const workerPorts = {
  listSalonIds: async () =>
    (await db.salon.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map(salon => salon.id),
  async process(ctx: TenantRequestContext, limit: number) {
    await processarListaEspera(ctx.salonId)
    await processarNotificacoes(ctx.salonId, limit)
    const result = await comunicacao.process(ctx, limit)
    await processarNotificacoes(ctx.salonId, limit)
    return result
  },
  diagnose: (ctx: TenantRequestContext) => comunicacao.diagnoseBacklog(ctx),
}

const opcoesLog = {
  onLog: (entry: Parameters<typeof formatSanitizedWorkerLog>[0]) => console.log(formatSanitizedWorkerLog(entry)),
  onTenantError: () => console.error('communication_worker_tenant_failed'),
  onCycleError: () => console.error('communication_worker_cycle_failed'),
}

try {
  if (process.argv.includes('--check')) {
    await sairJob('communication_worker_readiness', async signal => {
      let database = 'error'
      const stopCheck = AbortSignal.any([signal, controller.signal])
      try {
        await db.$queryRaw`SELECT 1`
        database = 'ok'
        const resultado = await processAvailableCommunications({
          ...workerPorts,
          process: async () => ({ processados: 0, enviados: 0, falhas: 0 }),
        }, { signal: stopCheck, strictDiagnosis: true })
        stopCheck.throwIfAborted()
        const backlog = resultado.backlogSummary
        const deliveryEnabled = process.env.FECHOU_WEBHOOK_DELIVERY_ENABLED === 'true'
        const state = backlog ? classifyCommunicationBacklog('', backlog, deliveryEnabled, new Date()).operationalStatus : 'idle'
        const falhas = state === 'attention_uncertain' || state === 'backlog_stalled' ? 1 : 0
        return { database, status: falhas ? 'degraded' : 'ok', state, deliveryMode: deliveryEnabled ? 'enabled' : 'disabled', backlog, falhas }
      } catch {
        return { database, status: 'error', falhas: 1 }
      }
    }, () => db.$disconnect())
  } else if (process.argv.includes('--once')) {
    await sairJob('communication_worker_once', async signal => {
      const result = await processAvailableCommunications(workerPorts, {
        ...opcoesLog,
        signal: AbortSignal.any([signal, controller.signal]),
      })
      return { ...result, falhas: result.falhas + result.tenantErrors }
    }, () => db.$disconnect())
  } else {
    try {
      await runCommunicationWorker(workerPorts, {
        intervalMs: Number(process.env.FECHOU_COMMUNICATION_WORKER_INTERVAL_MS) || 5000,
        signal: controller.signal,
        ...opcoesLog,
      })
      await comPrazo(db.$disconnect(), 2500)
    } catch {
      console.error('communication_worker_shutdown_failed')
      process.exit(1)
    }
  }
} finally {
  process.removeListener('SIGINT', stop)
  process.removeListener('SIGTERM', stop)
}
