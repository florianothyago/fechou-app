'use client'

import { ReadStateView } from '@/components/v3'
import { GestoraAgenda } from '@/features/agenda/screens/agenda-celular'
import { toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { AgendaDesktop } from './agenda-desktop'

/** Conteúdo da rota `/agenda` (gestora e recepcionista): computador = grade em colunas; celular = a agenda de bolso. */
export function AgendaPage() {
  const sessao = useShellMe()
  const computador = useIsDesktop()
  return (
    <ReadStateView
      state={toReadState(sessao)}
      onRetry={() => void sessao.refetch()}
      errorTitle="Não foi possível abrir a agenda"
      rows={3}
      className={computador ? 'w-full min-w-0' : 'mx-auto max-w-md'}
    >
      {(me) => (computador ? <AgendaDesktop me={me} /> : <GestoraAgenda me={me} />)}
    </ReadStateView>
  )
}
