import { useQuery } from '@tanstack/react-query'

import { requestJson } from '@/features/shared/http/request-json'
import { STALE_TIME_CADASTRO_MS } from '@/features/shared/query'
import { decodificarPerfil } from '../api/perfil'

/** Chave própria: dado da profissional logada, fora das famílias do salão; não sobrevive à tela. */
const CHAVE_PERFIL = ['profissional', 'perfil'] as const

/** `GET /api/profissional/me` (Perfil). */
export function usePerfil() {
  return useQuery({
    queryKey: CHAVE_PERFIL,
    queryFn: ({ signal }) => requestJson('/api/profissional/me', decodificarPerfil, { signal, cache: 'no-store' }),
    staleTime: STALE_TIME_CADASTRO_MS,
    gcTime: 0,
  })
}
