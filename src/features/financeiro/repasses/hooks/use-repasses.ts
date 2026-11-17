'use client'

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'

import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import {
  decodificarMovimentos,
  decodificarRepasses,
  decodificarSaldos,
  estornarMovimento,
  registrarRepasse,
  type ReciboRepasse,
} from '../api/repasses-contract'

/**
 * Repasses ao vivo: `repasse.registrado` invalida `financeiro.repasses` (lista, saldos e extratos, mapa em
 * `shared/live/event-keys.ts`). A lista vem de `/api/financeiro/repasses`; o vínculo e o total, de `/api/saldos`.
 */
export function useRepasses(salaoId: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.repasses(salaoId, 'lista'),
    queryFn: ({ signal }) => requestJson('/api/financeiro/repasses', decodificarRepasses, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useSaldos(salaoId: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.repasses(salaoId, 'saldos'),
    queryFn: ({ signal }) => requestJson('/api/saldos', decodificarSaldos, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/**
 * Extrato da profissional: páginas de `/api/financeiro/movimentos?profissionalId=` (o servidor já filtra; a tela não soma nada). "Ver mais" pede a próxima página pelo cursor.
 */
export function useExtrato(salaoId: string, profissionalId: string | null) {
  return useInfiniteQuery({
    queryKey: qk.financeiro.repasses(salaoId, { extrato: profissionalId ?? '' }),
    queryFn: ({ signal, pageParam }) =>
      requestJson(`/api/financeiro/movimentos?limit=100&profissionalId=${encodeURIComponent(profissionalId ?? '')}${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`, decodificarMovimentos, {
        signal,
        cache: 'no-store',
      }),
    initialPageParam: '',
    getNextPageParam: (ultima) => ultima.nextCursor ?? undefined,
    enabled: salaoId !== '' && profissionalId !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
}

const invalidarRepasses = (queryClient: ReturnType<typeof useQueryClient>, salaoId: string) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: qk.financeiro.repasses.prefixo(salaoId) }),
    queryClient.invalidateQueries({ queryKey: qk.financeiro.mes.prefixo(salaoId) }),
    queryClient.invalidateQueries({ queryKey: qk.financeiro.dia.prefixo(salaoId) }),
  ])

/** "Registrar repasse": uma intenção por profissional; repetir a mesma tentativa não paga duas vezes. */
export function useRegistrarRepasse(scope: CommandScope | null, profissionalId: string, aoConfirmar?: (r: ReciboRepasse) => void) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId ?? ''
  return useCommandController<ReciboRepasse>({
    scope,
    lane: `financeiro:repasse:${profissionalId}`,
    allowedFields: ['profissionalId', 'valor'],
    send: (p, chave, signal) => registrarRepasse({ profissionalId: String(p.profissionalId), valor: Number(p.valor) }, chave, signal),
    onConfirmed: async (r) => {
      aoConfirmar?.(r)
      if (salaoId) await invalidarRepasses(queryClient, salaoId)
    },
  })
}

/** Estorno compensatório de uma linha do extrato (cria linha nova; a original continua). */
export function useEstornar(scope: CommandScope | null, movimentoId: string, aoConfirmar?: () => void) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId ?? ''
  return useCommandController<unknown>({
    scope,
    lane: `financeiro:estorno:${movimentoId}`,
    allowedFields: ['id'],
    send: (p, chave, signal) => estornarMovimento(String(p.id), chave, signal),
    onConfirmed: async () => {
      aoConfirmar?.()
      if (salaoId) await invalidarRepasses(queryClient, salaoId)
    },
  })
}
