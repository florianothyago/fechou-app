import { useQuery } from '@tanstack/react-query'
import { requestJson } from '@/features/shared/http/request-json'
import { STALE_TIME_PADRAO_MS } from '@/features/shared/query'
import { URL_SERVICOS_PROFISSIONAL, decodificarServicosProfissional } from '../api/servicos'

/** Chave por salão e conta: nunca reaproveita lista de outra sessão. */
export function useServicosProfissional(salaoId: string, contaId: string) {
  return useQuery({
    queryKey: ['profissional', 'servicos', salaoId, contaId] as const,
    queryFn: ({ signal }) => requestJson(URL_SERVICOS_PROFISSIONAL, decodificarServicosProfissional, { signal, cache: 'no-store' }),
    enabled: salaoId !== '' && contaId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
    refetchOnMount: 'always',
  })
}
