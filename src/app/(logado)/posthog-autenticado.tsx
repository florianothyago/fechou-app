'use client'

import { useEffect } from 'react'
import { iniciarPostHog, type UsuarioDaObservabilidade } from '@/features/shared/analytics/posthog'

export function PostHogAutenticado({ id, salonId, papel }: UsuarioDaObservabilidade) {
  useEffect(() => {
    iniciarPostHog({ id, salonId, papel })
  }, [id, salonId, papel])

  return null
}
