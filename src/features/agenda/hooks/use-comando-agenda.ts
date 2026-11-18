'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
export { mensagemDeErro } from '../model/comando-agenda'
import { decodificarReciboAgenda, decodificarReciboBalcao } from '../api/hoje-contract'

/**
 * Escritas do balcão e da agenda pela base de comandos (`useCommandController`): intenção durável por aba,
 * chave de idempotência e recuperação de resultado incerto.
 * - `chegada` / `iniciar`: `POST /api/agenda/[id]/chegada|iniciar` (recibo `{ id, status, chegadaEm, iniciadoEm }`).
 * - `no-show`: `PUT /api/agenda/no-show` `{ agendamentoId }`.
 * - `cancelar`: `PUT /api/agenda/cancelar` `{ agendamentoId }`.
 * - `confirmar`: `POST /api/agendamentos/[id]/confirmar` (gestora/recepção registram que a cliente confirmou; FID-02).
 */
export type AcaoDeAgenda = 'chegada' | 'iniciar' | 'no-show' | 'cancelar' | 'confirmar'

const CAMPOS = ['agendamentoId'] as const

function enviar(acao: AcaoDeAgenda, agendamentoId: string, chave: string, signal: AbortSignal) {
  const cabecalhos = { 'Idempotency-Key': chave }
  if (acao === 'chegada' || acao === 'iniciar') {
    return requestJson(`/api/agenda/${encodeURIComponent(agendamentoId)}/${acao}`, decodificarReciboBalcao, {
      method: 'POST',
      headers: cabecalhos,
      signal,
    })
  }
  if (acao === 'confirmar') {
    return requestJson(`/api/agendamentos/${encodeURIComponent(agendamentoId)}/confirmar`, decodificarReciboAgenda, {
      method: 'POST',
      headers: cabecalhos,
      signal,
    })
  }
  return requestJson(acao === 'no-show' ? '/api/agenda/no-show' : '/api/agenda/cancelar', decodificarReciboAgenda, {
    method: 'PUT',
    headers: { ...cabecalhos, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agendamentoId }),
    signal,
  })
}


export function useComandoAgenda(
  acao: AcaoDeAgenda,
  agendamentoId: string,
  scope: CommandScope | null,
  aoConfirmar?: () => void,
) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId
  const controlador = useCommandController({
    scope,
    lane: `agenda:${acao}:${agendamentoId}`,
    allowedFields: CAMPOS,
    send: (payload, chave, signal) => enviar(acao, String(payload.agendamentoId), chave, signal),
    onConfirmed: async () => {
      aoConfirmar?.()
      if (!salaoId) return
      // O recibo confirmou: as telas leem de novo pelas famílias que o mapa evento → chaves também usa.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.inicio.todas(salaoId) }),
        queryClient.invalidateQueries({ queryKey: qk.agenda.todas(salaoId) }),
      ])
    },
  })
  const executar = React.useCallback(() => controlador.execute({ agendamentoId }), [controlador, agendamentoId])
  const ocupado = controlador.status === 'sending' || !controlador.hydrated
  const incerto = controlador.status === 'uncertain'
  const recusado = controlador.status === 'rejected' ? controlador.error : null
  return { controlador, executar, ocupado, incerto, recusado }
}

/** Desfazer "não veio": `DELETE /api/agenda/no-show` `{ id }` (só gestora, API-CONTRACTS § Agenda e balcão). */
export function useDesfazerNaoVeio(scope: CommandScope | null) {
  const queryClient = useQueryClient()
  return React.useCallback(
    async (agendamentoId: string) => {
      try {
        await requestJson('/api/agenda/no-show', decodificarReciboAgenda, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `desfazer-no-show:${agendamentoId}:${Date.now()}` },
          body: JSON.stringify({ id: agendamentoId }),
        })
        toast('Marcação desfeita.')
      } catch {
        toast('Não foi possível desfazer. Confira a agenda.')
      } finally {
        if (scope) {
          await queryClient.invalidateQueries({ queryKey: qk.inicio.todas(scope.salonId) })
          await queryClient.invalidateQueries({ queryKey: qk.agenda.todas(scope.salonId) })
        }
      }
    },
    [queryClient, scope],
  )
}

