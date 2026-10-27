import { requestJson } from '@/features/shared/http/request-json'
import { decodeClosingReceipt, decodeClosingRecoveryAppointment, decodeClosingRules } from './closing-contract'
import type { ClosingInput, ClosingRule, ClosingReceipt, ClosingRecoveryAppointment } from './closing-contract'

export async function getClosingRules(serviceId: string, signal?: AbortSignal): Promise<ClosingRule[]> {
  return requestJson(`/api/servicos/${encodeURIComponent(serviceId)}/reguas`, decodeClosingRules, { signal, cache: 'no-store' })
}

export async function getClosingRecoveryAppointment(appointmentId: string, signal?: AbortSignal): Promise<ClosingRecoveryAppointment> {
  return requestJson(`/api/atendimentos/${encodeURIComponent(appointmentId)}/fechamento`, decodeClosingRecoveryAppointment, { signal, cache: 'no-store' })
}

export async function submitClosing(input: ClosingInput, operationKey: string, signal?: AbortSignal): Promise<ClosingReceipt> {
  if (!/^[A-Za-z0-9:_-]{1,200}$/.test(operationKey)) throw new Error('Invalid operation key')
  return requestJson('/api/atendimentos/fechar', decodeClosingReceipt, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': operationKey },
    body: JSON.stringify(input),
    signal,
  })
}
