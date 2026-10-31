import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk } from '@/features/shared/query'
import { decodificarVisaoGeral, type VisaoGeral } from './visao-geral-contract'

export function useVisaoGeral(salaoId: string, periodo: 'mes' | 'ano', ref: string) {
  return useLiveQuery({
    queryKey: qk.financeiro.painel(salaoId, `${periodo}:${ref}`),
    queryFn: ({ signal }) =>
      requestJson<VisaoGeral>(
        `/api/financeiro/visao-geral?periodo=${encodeURIComponent(periodo)}&ref=${encodeURIComponent(ref)}`,
        decodificarVisaoGeral,
        { signal, cache: 'no-store' },
      ),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
}
