import { useQuery } from '@tanstack/react-query'

import { requestJson } from '@/features/shared/http/request-json'
import { qk } from '@/features/shared/query'

/** `GET /api/onboarding/status`: `true` quando o salão ainda não está pronto. Erro nunca bloqueia (sem nova tentativa). */
export function useOnboardingPendente(salonId: string, habilitado: boolean) {
  return useQuery({
    queryKey: qk.inicio.onboarding(salonId),
    queryFn: ({ signal }) =>
      requestJson('/api/onboarding/status', (entrada) => (entrada as { completo?: unknown } | null)?.completo === false, { signal, cache: 'no-store' }),
    enabled: habilitado,
    retry: false,
  })
}
