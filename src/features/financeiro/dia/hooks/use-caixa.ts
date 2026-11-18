'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { decodificarDespesas, decodificarDia, fecharCaixa, previaConferencia, FORMAS, type FecharCaixaPedido, type Forma } from '../api/caixa-contract'

/**
 * Caixa do dia (`GET /api/financeiro/dia?data`). Ao vivo: `atendimento.concluido`, `despesa.lancada` e
 * `caixa.fechado` invalidam `financeiro.dia` (mapa único em `shared/live/event-keys.ts`).
 */
export function useCaixaDoDia(salaoId: string, data: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.dia(salaoId, data ?? ''),
    queryFn: ({ signal }) =>
      requestJson(`/api/financeiro/dia?data=${encodeURIComponent(data ?? '')}`, decodificarDia, { signal, cache: 'no-store' }),
    enabled: salaoId !== '' && data !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Despesas do mês (`GET /api/financeiro/despesas?mes`); a tela filtra as pagas no dia, sem somar. */
export function useDespesasDoMes(salaoId: string, mes: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.despesas(salaoId, mes ?? ''),
    queryFn: ({ signal }) =>
      requestJson(`/api/financeiro/despesas?mes=${encodeURIComponent(mes ?? '')}`, decodificarDespesas, { signal, cache: 'no-store' }),
    enabled: salaoId !== '' && mes !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/**
 * "Fechar o caixa de hoje" pela base de comandos: uma intenção por dia, chave estável para repetir a mesma
 * tentativa se a resposta se perder. O fechamento devolvido é o registro imutável do dia.
 */
export function useFecharCaixa(scope: CommandScope | null, data: string, aoConfirmar?: () => void) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId ?? ''
  return useCommandController({
    scope,
    lane: `financeiro:fechar-caixa:${data}`,
    allowedFields: ['data', 'formas', 'motivo'],
    send: (payload, chave, signal) => {
      const formas = (payload.formas as Array<{ forma: string; informado: number }>).filter((f): f is { forma: Forma; informado: number } =>
        (FORMAS as readonly string[]).includes(f.forma),
      )
      const pedido: FecharCaixaPedido = { data: String(payload.data), formas }
      if (typeof payload.motivo === 'string' && payload.motivo) pedido.motivo = payload.motivo
      return fecharCaixa(pedido, chave, signal)
    },
    onConfirmed: async (dia) => {
      if (salaoId) queryClient.setQueryData(qk.financeiro.dia(salaoId, dia.data), dia)
      aoConfirmar?.()
      if (salaoId) await queryClient.invalidateQueries({ queryKey: qk.financeiro.dia.prefixo(salaoId) })
    },
  })
}

/**
 * Diferença da conferência calculada pelo servidor (`POST .../fechamento-caixa/previa`) para os valores digitados.
 * `formas` só vai quando todas as cinco estão preenchidas; a chave é o texto digitado, então só pergunta ao parar de digitar.
 */
export function usePreviaConferencia(data: string, formas: Array<{ forma: Forma; informado: number }> | null) {
  const chave = formas ? formas.map((f) => `${f.forma}:${f.informado}`).join('|') : ''
  return useQuery({
    queryKey: ['financeiro', 'caixa-previa', data, chave],
    queryFn: ({ signal }) => previaConferencia({ data, formas: formas ?? [] }, signal),
    enabled: formas !== null,
    staleTime: 0,
    gcTime: 60_000,
    retry: false,
    placeholderData: (anterior) => anterior,
  })
}
