'use client'

import { useQueryClient } from '@tanstack/react-query'

import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
import { decodificarRecibo } from '@/features/agenda/agenda-contract'

/**
 * "Chegou · começar" (lab `pro-01`): registra a chegada (idempotente) e começa o atendimento, nesta ordem.
 * Se a cliente já está na espera, só começa. Pela base de comandos: uma intenção por aba e recuperação de resultado incerto.
 */
export function useChegouComecar(scope: CommandScope | null, agendamentoId: string, jaChegou: boolean, aoConfirmar?: () => void) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId
  return useCommandController({
    scope,
    lane: `agenda:comecar:${agendamentoId}`,
    allowedFields: ['agendamentoId'],
    send: async (payload, chave, signal) => {
      const id = encodeURIComponent(String(payload.agendamentoId))
      if (!jaChegou) {
        await requestJson(`/api/agenda/${id}/chegada`, decodificarRecibo, { method: 'POST', headers: { 'Idempotency-Key': `${chave}:chegada` }, signal })
      }
      return requestJson(`/api/agenda/${id}/iniciar`, decodificarRecibo, { method: 'POST', headers: { 'Idempotency-Key': `${chave}:iniciar` }, signal })
    },
    onConfirmed: async () => {
      aoConfirmar?.()
      if (!salaoId) return
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.inicio.todas(salaoId) }), queryClient.invalidateQueries({ queryKey: qk.agenda.todas(salaoId) })])
    },
  })
}

/** Frase honesta para a recusa de começar. */
export function explicarRecusaDeComecar(erro: Error | null): string {
  if (erro instanceof HttpError) {
    if (erro.kind === 'conflict') return 'Esse atendimento mudou enquanto você mexia. A agenda foi atualizada.'
    if (erro.kind === 'forbidden') return 'Você só pode começar atendimentos da sua agenda.'
    if (erro.kind === 'network') return 'Sem conexão. Nada foi perdido: tente de novo.'
  }
  return 'Não foi possível começar agora. Confira a agenda e tente de novo.'
}
