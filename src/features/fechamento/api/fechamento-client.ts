import { requestJson } from '@/features/shared/http/request-json'
import { z } from 'zod'
import {
  decodeClosingPreview,
  decodeClosingReceipt,
  decodeClosingRecoveryAppointment,
  decodeClosingRules,
  decodeReturnSuggestion,
} from './fechamento-contract'
import type {
  ClosingInput,
  ClosingPreview,
  ClosingPreviewInput,
  ClosingRule,
  ClosingReceipt,
  ClosingRecoveryAppointment,
  ClosingReturnSuggestion,
} from './fechamento-contract'

export async function getClosingRules(serviceId: string, signal?: AbortSignal): Promise<ClosingRule[]> {
  return requestJson(`/api/servicos/${encodeURIComponent(serviceId)}/reguas`, decodeClosingRules, { signal, cache: 'no-store' })
}

// This existing endpoint returns only active professionals in the manager's salon.
// Keep the client projection limited to the fields needed by the selectors.
export async function getClosingProfessionals(signal?: AbortSignal): Promise<{ id: string; nome: string }[]> {
  return requestJson('/api/profissionais', value => z.array(z.object({
    id: z.string().min(1), nome: z.string().min(1),
  })).parse(value), { signal, cache: 'no-store' })
}

export async function getClosingRecoveryAppointment(appointmentId: string, signal?: AbortSignal): Promise<ClosingRecoveryAppointment> {
  return requestJson(`/api/atendimentos/${encodeURIComponent(appointmentId)}/fechamento`, decodeClosingRecoveryAppointment, { signal, cache: 'no-store' })
}

export async function getClosingPreview(input: ClosingPreviewInput, signal?: AbortSignal): Promise<ClosingPreview> {
  return requestJson('/api/atendimentos/previa', decodeClosingPreview, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
    cache: 'no-store',
  })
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

export async function getReturnSuggestion(clienteId: string, profissionalId: string, signal?: AbortSignal): Promise<ClosingReturnSuggestion> {
  return requestJson(`/api/clientes/${encodeURIComponent(clienteId)}/sugestao-retorno?profissionalId=${encodeURIComponent(profissionalId)}`, decodeReturnSuggestion, { signal, cache: 'no-store' })
}

/** Adicionais que o serviço aceita (alimenta "+ Adicionar"). */
export async function getServiceAddons(serviceId: string, signal?: AbortSignal): Promise<{ id: string; nome: string; preco: number }[]> {
  return requestJson('/api/servicos', value => {
    const lista = z.array(z.object({
      id: z.string(),
      upsells: z.array(z.object({ id: z.string(), nome: z.string(), preco: z.number() })).default([]),
    })).parse(value)
    return lista.find(s => s.id === serviceId)?.upsells ?? []
  }, { signal, cache: 'no-store' })
}

export async function scheduleReturn(
  dados: { profissionalId: string; servicoId: string; clienteId: string; dataHora: string },
  operationKey: string,
  signal?: AbortSignal,
): Promise<void> {
  await requestJson('/api/agenda', () => undefined, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': operationKey },
    body: JSON.stringify(dados),
    signal,
  })
}
