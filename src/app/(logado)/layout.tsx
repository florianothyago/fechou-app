import type { ReactNode } from 'react'
import { AppShell } from '@/features/shell'
import { lerSessaoParaObservabilidade } from '@/shared/observability/sessao-equipe'
import { AppDocument } from '../app-document'
import { PostHogAutenticado } from './posthog-autenticado'

export { metadata } from '../app-document'

export default async function LayoutLogado({ children }: { children: ReactNode }) {
  const sessao = await lerSessaoParaObservabilidade()

  return (
    <AppDocument>
      {sessao && <PostHogAutenticado id={sessao.userId} salonId={sessao.salonId} papel={sessao.role} />}
      <AppShell>{children}</AppShell>
    </AppDocument>
  )
}
