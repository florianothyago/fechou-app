'use client'

import type { ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'

import { Toaster } from '@/components/ui/sonner'
import { QueryProvider } from '@/features/shared/query'

/**
 * Providers montados uma vez, no layout raiz (`src/app/layout.tsx`):
 * TanStack Query (`QueryProvider`), movimento reduzido conforme o sistema (`MotionConfig reducedMotion="user"`)
 * e o único `Toaster` do sonner (avisos com "Desfazer"; acima da barra inferior no celular).
 * O canal ao vivo (`LiveEventsProvider`) precisa do salão da sessão e por isso é montado pela moldura (`AppShell`).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster position="bottom-center" mobileOffset={{ bottom: 104 }} />
      </MotionConfig>
    </QueryProvider>
  )
}
