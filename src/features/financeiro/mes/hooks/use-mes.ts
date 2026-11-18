import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { decodificarMes } from '../api/mes'

export function useMes(salaoId: string, mes: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.mes(salaoId, mes),
    queryFn: ({ signal }) => requestJson(`/api/financeiro/mes?mes=${encodeURIComponent(mes)}`, decodificarMes, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
