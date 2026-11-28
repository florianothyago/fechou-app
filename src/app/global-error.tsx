'use client'

import NextError from 'next/error'
import { useEffect } from 'react'

import { estadoPostHog } from '@/features/shared/analytics/estado-posthog'

export default function GlobalError({
  error,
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
      <body>
        <NextError statusCode={0} />
      </body>
    </html>
  )
}
