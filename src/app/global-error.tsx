'use client'

import { useEffect } from 'react'

import { estadoPostHog } from '@/features/shared/analytics/estado-posthog'
import { TelaDeAviso } from '@/features/shared/feedback/tela-de-aviso'
import './globals.css'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (estadoPostHog.cliente) {
      void import('@/features/shared/analytics/posthog')
        .then(({ capturarErroCliente }) => capturarErroCliente(error))
        .catch(() => {})
    }
  }, [error])

  return (
    <html lang="pt-BR">
      <body className="bg-background font-sans text-ink antialiased">
        <TelaDeAviso titulo="Algo deu errado" texto="O app não conseguiu abrir. Nada foi apagado." onTentarDeNovo={reset} />
      </body>
    </html>
  )
}
