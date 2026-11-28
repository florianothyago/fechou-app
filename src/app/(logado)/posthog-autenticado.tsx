'use client'

import { useEffect } from 'react'
import posthog from 'posthog-js'
import { iniciarPostHog, type UsuarioDaObservabilidade } from '@/features/shared/analytics/posthog'

export function PostHogAutenticado({ id, salonId, papel }: UsuarioDaObservabilidade) {
  useEffect(() => {
    iniciarPostHog({ id, salonId, papel }, posthog)
  }, [id, salonId, papel])

  return null
}
