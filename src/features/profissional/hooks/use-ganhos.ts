import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { decodificarGanhos, type PeriodoDeGanhos } from '../api/ganhos-contract'

/** Ganhos da profissional logada. Ao vivo: `atendimento.concluido` e `repasse.registrado` invalidam a família `ganhos`. */
export function useGanhos(salaoId: string, periodo: PeriodoDeGanhos, refData: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.ganhos.resumo(salaoId, { periodo, ref: refData ?? '' }),
    queryFn: ({ signal }) =>
      requestJson(
        `/api/profissional/ganhos?periodo=${periodo}&ref=${encodeURIComponent(refData ?? '')}`,
        decodificarGanhos,
        { signal, cache: 'no-store' },
      ),
    enabled: refData !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
