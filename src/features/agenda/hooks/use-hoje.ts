'use client'

import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { decodificarHoje } from '@/features/agenda/api/hoje-contract'

/**
 * Rotina do dia (`GET /api/agenda/hoje`). Sem `data`, o servidor escolhe "hoje" no fuso do salão.
 * Ao vivo: `atendimento.chegada`, `atendimento.iniciado`, `atendimento.concluido` e `agendamento.*`
 * invalidam a família `inicio` (mapa único em `shared/live/event-keys.ts`); sem canal, refaz a cada 30 s.
 */
export function useHoje(salaoId: string, data?: string) {
  const consulta = useLiveQuery({
    queryKey: qk.inicio.hoje(salaoId, data ?? 'hoje'),
    queryFn: ({ signal }) =>
      requestJson(`/api/agenda/hoje${data ? `?data=${encodeURIComponent(data)}` : ''}`, decodificarHoje, {
        signal,
        cache: 'no-store',
      }),
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
