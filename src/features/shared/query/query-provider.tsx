'use client'

import type { ReactNode } from 'react'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { getQueryClient } from './query-client'

/**
 * Provider do TanStack Query no padrão do guia do Next: cliente novo por requisição no
 * servidor e único no navegador. Montar uma vez, no layout autenticado (M1.UI-SHELL).
 * `client` existe só para testes.
 */
export function QueryProvider({ children, client }: { children: ReactNode; client?: QueryClient }) {
  return <QueryClientProvider client={client ?? getQueryClient()}>{children}</QueryClientProvider>
}
