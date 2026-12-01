'use client'

import { useEffect } from 'react'

import { estadoPostHog } from '@/features/shared/analytics/estado-posthog'
import { TelaDeAviso } from '@/features/shared/feedback/tela-de-aviso'
// Também é usada fora dos layouts das áreas, onde ninguém mais carrega os estilos.
import './globals.css'

export default function ErroDaPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Sem este registro o erro deixaria de chegar ao PostHog, porque não sobe mais até o `global-error`.
  useEffect(() => {
    if (estadoPostHog.cliente) {
      void import('@/features/shared/analytics/posthog')
        .then(({ capturarErroCliente }) => capturarErroCliente(error))
        .catch(() => {})
    }
  }, [error])

  return <TelaDeAviso titulo="Algo deu errado" texto="Não foi possível abrir esta tela. Nada foi apagado." onTentarDeNovo={reset} />
}
