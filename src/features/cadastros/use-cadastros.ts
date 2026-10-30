'use client'

import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandIntentStore, CommandPayload } from '@/features/shared/commands/command-intent'
import { STALE_TIME_CADASTRO_MS, qk, toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import { carregarProfissionais, carregarReguas, carregarServicos, mensagemDeErro } from './clients/cadastros-client'

function useSalaoId(): string {
  const { data } = useShellMe()
  return data?.salonId ?? ''
}

export function useServicos() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.cadastros.servicos(salaoId),
    queryFn: ({ signal }) => carregarServicos(signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useReguas() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.cadastros.reguas(salaoId),
    queryFn: ({ signal }) => carregarReguas(signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useProfissionais() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.cadastros.profissionais(salaoId),
    queryFn: ({ signal }) => carregarProfissionais(signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

export interface ComandoCadastro {
  ocupado: boolean
  /** A resposta se perdeu: o servidor pode ou não ter salvo. `tentarDeNovo` repete a MESMA tentativa. */
  incerto: boolean
  erro: string | null
  executar(payload: CommandPayload): void
  tentarDeNovo(): void
  limpar(): void
}

/**
 * Escrita de cadastro pela base de comandos (`useCommandController`): uma intenção por faixa, com chave estável
 * para repetir a mesma tentativa. Ao confirmar, recarrega os três cadastros (serviço, régua e equipe se citam)
 * e a prontidão do salão.
 */
export function useComandoCadastro<T>({
  faixa,
  campos,
  enviar,
  aoConfirmar,
  store,
}: {
  faixa: string
  campos: readonly string[]
  enviar: (payload: Readonly<CommandPayload>, chave: string, signal: AbortSignal) => Promise<T>
  aoConfirmar?: (recibo: T) => void
  store?: CommandIntentStore
}): ComandoCadastro {
  const { data: me } = useShellMe()
  const queryClient = useQueryClient()
  const salaoId = me?.salonId ?? ''
  const comando = useCommandController<T>({
    scope: me ? { salonId: me.salonId, userId: me.id } : null,
    lane: `cadastros:${faixa}`,
    allowedFields: campos,
    store,
    send: enviar,
    onConfirmed: async (recibo) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.cadastros.todas(salaoId) }),
        queryClient.invalidateQueries({ queryKey: qk.inicio.onboarding(salaoId) }),
        queryClient.invalidateQueries({ queryKey: qk.agenda.catalogo(salaoId) }),
      ])
      aoConfirmar?.(recibo)
    },
  })
  const executar = useCallback((payload: CommandPayload) => void comando.execute(payload), [comando.execute])
  const tentarDeNovo = useCallback(() => void comando.retry(), [comando.retry])
  return {
    ocupado: ['prepared', 'sending', 'uncertain'].includes(comando.status),
    incerto: comando.status === 'uncertain',
    erro: comando.error ? mensagemDeErro(comando.error) : null,
    executar,
    tentarDeNovo,
    limpar: comando.clear,
  }
}
