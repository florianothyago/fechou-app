import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { parceriasSchema, type PeriodoParceria } from '../api/parcerias'

/** Divisão por parceria (`GET /api/financeiro/parcerias?periodo=dia|semana|mes&ref=YYYY-MM-DD`). */
export function useParcerias(salaoId: string, periodo: PeriodoParceria, ref: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.painel(salaoId, `parcerias-${periodo}-${ref ?? ''}`),
    queryFn: ({ signal }) =>
      requestJson(
        `/api/financeiro/parcerias?periodo=${periodo}&ref=${encodeURIComponent(ref ?? '')}`,
        (v) => parceriasSchema.parse(v),
        { signal, cache: 'no-store' },
      ),
    enabled: salaoId !== '' && ref !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
