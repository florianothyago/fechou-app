'use client'

import NextError from 'next/error'
import { useEffect } from 'react'

import { capturarErroCliente } from '@/features/shared/analytics/posthog'

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    capturarErroCliente(error)
  }, [error])

  return (
    <html lang="pt-BR">
      <body>
        <NextError statusCode={0} />
      </body>
    </html>
  )
}
