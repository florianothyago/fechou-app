'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'

import type { CommandPayload, CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController, type CommandController } from '@/features/shared/commands/use-command-controller'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
import { decodificarRecibo, decodificarReciboCriar } from '../api/agenda-contract'

/**
 * Escritas da Agenda pela base de comandos (`useCommandController`): intenção por aba, chave de idempotência e
 * recuperação de resultado incerto. A tela só PROPÕE; quem grava é o comando, e só depois da confirmação da pessoa.
 *
 * - reagendar: `PUT /api/agenda/reagendar` `{ agendamentoId, novaDataHora, profissionalId? }` (só gestora e recepção);
 * - criar: `POST /api/agenda` `{ profissionalId, servicoId, dataHora, clienteId | clienteNovo }`;
 * - bloquear: `POST /api/agenda/bloqueio` (balcão) ou `POST /api/profissional/bloqueio` (profissional);
 * - desfazer bloqueio: `DELETE /api/agenda/bloqueio` `{ agendamentoId }`.
 */

type Json = CommandPayload

function useInvalidarAgenda(scope: CommandScope | null) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId
  return React.useCallback(async () => {
    if (!salaoId) return
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.inicio.todas(salaoId) }),
      queryClient.invalidateQueries({ queryKey: qk.agenda.todas(salaoId) }),
    ])
  }, [queryClient, salaoId])
}

const json = (chave: string) => ({ 'Idempotency-Key': chave, 'Content-Type': 'application/json' })

export function useComandoReagendar(scope: CommandScope | null, agendamentoId: string, aoConfirmar?: () => void): CommandController<Record<string, unknown>> {
  const invalidar = useInvalidarAgenda(scope)
  return useCommandController({
    scope,
    lane: `agenda:reagendar:${agendamentoId}`,
    allowedFields: ['agendamentoId', 'novaDataHora', 'profissionalId'],
    send: (payload, chave, signal) =>
      requestJson('/api/agenda/reagendar', decodificarRecibo, { method: 'PUT', headers: json(chave), body: JSON.stringify(payload), signal }),
    onConfirmed: async () => {
      aoConfirmar?.()
      await invalidar()
    },
  })
}

export type ReciboDeCriar = ReturnType<typeof decodificarReciboCriar>

export function useComandoCriar(scope: CommandScope | null, aoConfirmar?: (recibo: ReciboDeCriar) => void | Promise<void>): CommandController<ReciboDeCriar> {
  const invalidar = useInvalidarAgenda(scope)
  return useCommandController({
    scope,
    lane: 'agenda:criar',
    allowedFields: ['profissionalId', 'servicoId', 'dataHora', 'clienteId', 'clienteNovo', 'upsellIds'],
    send: (payload, chave, signal) =>
      requestJson('/api/agenda', decodificarReciboCriar, { method: 'POST', headers: json(chave), body: JSON.stringify(payload), signal }),
    onConfirmed: async (recibo) => {
      await aoConfirmar?.(recibo)
      await invalidar()
    },
  })
}

export function useComandoBloquear(
  scope: CommandScope | null,
  papel: 'gestor' | 'recepcionista' | 'profissional',
  aoConfirmar?: (bloqueioId: string | null) => void,
): CommandController<Record<string, unknown>> {
  const invalidar = useInvalidarAgenda(scope)
  return useCommandController({
    scope,
    lane: 'agenda:bloquear',
    allowedFields: ['profissionalId', 'data', 'horaInicio', 'duracaoMinutos', 'motivo'],
    send: (payload, chave, signal) =>
      requestJson(papel === 'profissional' ? '/api/profissional/bloqueio' : '/api/agenda/bloqueio', decodificarRecibo, {
        method: 'POST',
        headers: json(chave),
        body: JSON.stringify(payload),
        signal,
      }),
    onConfirmed: async (recibo) => {
      const bloqueio = recibo.bloqueio
      const id = bloqueio && typeof bloqueio === 'object' && typeof (bloqueio as { id?: unknown }).id === 'string' ? (bloqueio as { id: string }).id : null
      aoConfirmar?.(id)
      await invalidar()
    },
  })
}

/** Desfazer um bloqueio recém-criado. Devolve `true` quando o servidor confirmou. */
export function useDesfazerBloqueio(scope: CommandScope | null) {
  const invalidar = useInvalidarAgenda(scope)
  return React.useCallback(
    async (agendamentoId: string): Promise<boolean> => {
      try {
        await requestJson('/api/agenda/bloqueio', decodificarRecibo, {
          method: 'DELETE',
          headers: json(`desfazer-bloqueio:${agendamentoId}:${Date.now()}`),
          body: JSON.stringify({ agendamentoId }),
        })
        return true
      } catch {
        return false
      } finally {
        await invalidar()
      }
    },
    [invalidar],
  )
}

/** `POST /api/agenda/[id]/chegada` fora do botão (usado por "Chegou sem horário", depois de marcar). */
export async function registrarChegada(agendamentoId: string): Promise<boolean> {
  try {
    await requestJson(`/api/agenda/${encodeURIComponent(agendamentoId)}/chegada`, decodificarRecibo, {
      method: 'POST',
      headers: { 'Idempotency-Key': `chegada-sem-horario:${agendamentoId}` },
    })
    return true
  } catch {
    return false
  }
}

/** Frase curta e honesta para a recusa de uma escrita da agenda. O corpo do erro não é guardado pelo transporte. */
export function explicarRecusa(erro: Error | null, quando: 'remarcar' | 'marcar' | 'bloquear'): string {
  const verbo = quando === 'remarcar' ? 'remarcar' : quando === 'marcar' ? 'marcar' : 'bloquear'
  if (erro instanceof HttpError) {
    if (erro.kind === 'conflict') return `Não foi possível ${verbo}: esse horário já está ocupado. Nada mudou na agenda.`
    if (erro.kind === 'validation') {
      return quando === 'remarcar'
        ? 'Não foi possível remarcar: o horário está fora do expediente ou a profissional escolhida não faz este serviço. Nada mudou na agenda.'
        : `Não foi possível ${verbo}: confira o horário, o serviço e os dados da cliente. Nada foi gravado.`
    }
    if (erro.kind === 'forbidden') return 'Você não tem permissão para esta ação.'
    if (erro.kind === 'not-found') return `Não foi possível ${verbo}: o atendimento não existe mais. A agenda foi atualizada.`
    if (erro.kind === 'network') return 'Sem conexão. Confira a internet e tente de novo: nada foi gravado duas vezes.'
  }
  return `Não foi possível ${verbo} agora. A agenda continua como estava; tente de novo.`
}

export type { Json }
