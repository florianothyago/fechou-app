import { describe, expect, it, vi } from 'vitest'
import { classifyCommunicationBacklog } from '../ComunicacaoUseCases'
import {
  formatSanitizedWorkerLog,
  processAvailableCommunications,
  type SanitizedWorkerLogEvent,
} from '../ComunicacaoWorker'

describe('CommunicationWorker', () => {
  it('drains each tenant in bounded batches and isolates tenant failures', async () => {
    const calls: Array<[string, string]> = []
    const counts = new Map<string, number>()
    const logs: SanitizedWorkerLogEvent[] = []
    const result = await processAvailableCommunications(
      {
        listSalonIds: async () => ['salon-a', 'salon-b', 'salon-c'],
        process: async (ctx, limit) => {
          calls.push([ctx.salonId, ctx.userId])
          expect(ctx.role).toBe('gestor')
          expect(limit).toBe(2)
          if (ctx.salonId === 'salon-b') throw new Error('tenant failure')
          const count = (counts.get(ctx.salonId) ?? 0) + 1
          counts.set(ctx.salonId, count)
          return count === 1
            ? { processados: 2, enviados: 1, falhas: 0 }
            : { processados: 0, enviados: 0, falhas: 0 }
        },
      },
      {
        batchSize: 2,
        correlationId: 'wrk-fixed-test',
        onTenantError: vi.fn(),
        onLog: entry => logs.push(entry),
      },
    )
    expect(result).toMatchObject({
      correlationId: 'wrk-fixed-test',
      tenants: 3,
      processados: 4,
      enviados: 2,
      falhas: 0,
      tenantErrors: 1,
    })
    expect(calls.filter(([salon]) => salon === 'salon-a')).toHaveLength(2)
    expect(calls.some(([salon]) => salon === 'salon-c')).toBe(true)
    expect(logs.some(item => item.event === 'communication_worker_tenant_error')).toBe(true)
    expect(logs.some(item => item.event === 'communication_worker_cycle_completed')).toBe(true)
  })

  it('caps per-tenant draining to protect other tenants', async () => {
    const process = vi.fn(async () => ({ processados: 1, enviados: 0, falhas: 0 }))
    const result = await processAvailableCommunications(
      { listSalonIds: async () => ['salon'], process },
      { batchSize: 1, maxBatchesPerTenant: 3 },
    )
    expect(result.processados).toBe(3)
    expect(process).toHaveBeenCalledTimes(3)
  })

  it('AC-OPS2.2 & AC-OPS2.3: classifies backlog states and strips sensitive fields from worker logs', async () => {
    const now = new Date('2026-10-27T18:00:00.000Z')

    const stalled = classifyCommunicationBacklog(
      'salon-1',
      {
        pendingEventsCount: 2,
        oldestPendingEventAgeMs: 180000,
        expiredEventLeasesCount: 1,
        dueWebhookMessagesCount: 0,
        expiredMessageLeasesCount: 0,
        uncertainMessagesCount: 0,
        retryableFailedMessagesCount: 0,
        blockedMessagesCount: 1,
      },
      false,
      now,
    )
    expect(stalled.operationalStatus).toBe('backlog_stalled')

    const providerDisabled = classifyCommunicationBacklog(
      'salon-1',
      {
        pendingEventsCount: 0,
        oldestPendingEventAgeMs: null,
        expiredEventLeasesCount: 0,
        dueWebhookMessagesCount: 3,
        expiredMessageLeasesCount: 0,
        uncertainMessagesCount: 0,
        retryableFailedMessagesCount: 1,
        blockedMessagesCount: 0,
      },
      false,
      now,
    )
    expect(providerDisabled.operationalStatus).toBe('provider_disabled')

    const uncertain = classifyCommunicationBacklog(
      'salon-1',
      {
        pendingEventsCount: 0,
        oldestPendingEventAgeMs: null,
        expiredEventLeasesCount: 0,
        dueWebhookMessagesCount: 1,
        expiredMessageLeasesCount: 0,
        uncertainMessagesCount: 1,
        retryableFailedMessagesCount: 0,
        blockedMessagesCount: 0,
      },
      true,
      now,
    )
    expect(uncertain.operationalStatus).toBe('attention_uncertain')

    // Verifica que formatSanitizedWorkerLog remove chaves proibidas se injetadas acidentalmente
    const rawLog = {
      event: 'communication_worker_cycle_completed',
      correlationId: 'wrk-sanitize-1',
      timestamp: now.toISOString(),
      salonId: 'salon-1',
      durationMs: 42,
      status: 'ok',
      processados: 3,
      enviados: 2,
      falhas: 0,
      conteudo: 'Mensagem secreta do cliente',
      telefoneDestino: '5511999999999',
      webhookSecret: 'segredo-hmac',
      accessToken: 'grant-publico',
    } as unknown as SanitizedWorkerLogEvent

    const serialized = formatSanitizedWorkerLog(rawLog)
    expect(serialized).toContain('wrk-sanitize-1')
    expect(serialized).not.toContain('Mensagem secreta do cliente')
    expect(serialized).not.toContain('5511999999999')
    expect(serialized).not.toContain('segredo-hmac')
    expect(serialized).not.toContain('grant-publico')
  })
})

it('para entre lotes quando recebe sinal e registra falhas no estado do ciclo', async () => {
  const signal = new AbortController()
  const logs = vi.fn()
  const process = vi.fn(async () => {
    signal.abort()
    return { processados: 1, enviados: 0, falhas: 1 }
  })
  const result = await processAvailableCommunications({
    listSalonIds: async () => ['s1', 's2'],
    process,
  }, { signal: signal.signal, onLog: logs })
  expect(process).toHaveBeenCalledTimes(1)
  expect(result.falhas).toBe(1)
  expect(logs).toHaveBeenCalledWith(expect.objectContaining({ event: 'communication_worker_cycle_completed', status: 'degraded' }))
})
