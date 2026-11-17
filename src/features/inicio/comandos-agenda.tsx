'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { decodificarReciboAgenda, decodificarReciboBalcao } from './hoje-contract'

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

export function mensagemDeErro(error: Error | null): string {
  if (!error) return ''
  if (error instanceof HttpError) {
    if (error.kind === 'conflict') return 'O atendimento mudou enquanto você mexia. A lista foi atualizada.'
    if (error.kind === 'forbidden') return 'Você não tem permissão para esta ação.'
    if (error.kind === 'network') return 'Sem conexão. Nada foi perdido: tente de novo.'
  }
  return 'Não foi possível concluir. Confira a lista e tente de novo.'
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

export interface BotaoComandoProps {
  acao: AcaoDeAgenda
  agendamentoId: string
  scope: CommandScope | null
  /** Texto do botão parado. */
  rotulo: React.ReactNode
  /** Roda depois do recibo confirmado (aviso, fechar painel). */
  aoConfirmar?: () => void
  className?: string
  /** `aria-label` quando o texto sozinho não identifica a cliente (ex.: "Chegou" em várias linhas). */
  rotuloAcessivel?: string
  icone?: React.ReactNode
}

/** Botão de comando com estados: parado, enviando, incerto ("Tentar de novo") e recusado (mensagem abaixo). */
export function BotaoComando({ acao, agendamentoId, scope, rotulo, aoConfirmar, className, rotuloAcessivel, icone }: BotaoComandoProps) {
  const { controlador, executar, ocupado, incerto, recusado } = useComandoAgenda(acao, agendamentoId, scope, aoConfirmar)
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={ocupado || !scope}
        aria-busy={controlador.status === 'sending'}
        aria-label={rotuloAcessivel}
        onClick={() => void (incerto ? controlador.retry() : executar())}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-[transform,background-color] duration-200 ease-standard active:scale-[.97] disabled:opacity-60 motion-reduce:transition-none md:min-h-9',
          focusRing,
          className,
        )}
      >
        {controlador.status === 'sending' ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : icone}
        {incerto ? 'Tentar de novo' : rotulo}
      </button>
      {recusado || (incerto && controlador.error) ? (
        <span role="alert" className="max-w-[26ch] text-right text-caption text-red">
          {mensagemDeErro(recusado ?? controlador.error)}
        </span>
      ) : null}
    </span>
  )
}
