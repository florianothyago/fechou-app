'use client'

import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { decodificarGrade } from '@/features/agenda/api/grade-contract'

/**
 * Grade do dia por profissional. `agendamento.*` e `atendimento.*` invalidam a família `agenda`
 * (mapa único em `shared/live/event-keys.ts`); trocar de dia mantém o dia anterior na tela enquanto carrega.
 */
export function useGrade(salaoId: string, data: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.agenda.grade(salaoId, data ?? ''),
    queryFn: ({ signal }) =>
      requestJson(`/api/agenda-grid?data=${encodeURIComponent(data ?? '')}`, decodificarGrade, { signal, cache: 'no-store' }),
    enabled: data !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
