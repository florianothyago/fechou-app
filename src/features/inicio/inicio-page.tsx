'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'

import { ReadStateView } from '@/components/v3'
import { chaveOnboardingVisto } from '@/features/onboarding/onboarding-gestora'
import { requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { GestoraInicio } from '@/features/gestora-mobile/gestora-inicio'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { InicioDesktop } from './inicio-desktop'

function onboardingJaVisto(salonId: string): boolean {
  try {
    return window.localStorage.getItem(chaveOnboardingVisto(salonId)) === '1'
  } catch {
    return false
  }
}

/**
 * Primeiro acesso (lab `onb-01` … `onb-05`): enquanto o salão não está pronto e a gestora ainda não passou pelo
 * assistente neste navegador, o Início leva para `/onboarding`. Erro na checagem nunca bloqueia o Início.
 */
function PortaDoOnboarding({ me }: { me: ShellMe }) {
  const router = useRouter()
  const [visto] = React.useState(() => onboardingJaVisto(me.salonId))
  const consulta = useQuery({
    queryKey: qk.inicio.onboarding(me.salonId),
    queryFn: ({ signal }) =>
      requestJson('/api/onboarding/status', (entrada) => (entrada as { completo?: unknown } | null)?.completo === false, { signal, cache: 'no-store' }),
    enabled: me.papel === 'gestor' && !visto,
    retry: false,
  })
  const pendente = consulta.data === true
  React.useEffect(() => {
    if (pendente) router.replace('/onboarding')
  }, [pendente, router])
  return null
}

/** Computador: rotina do dia com trilho lateral. Celular: o Início de bolso (`gestora-mobile`). Mesmo dado, mesma regra de papel. */
function InicioDoPapel({ me }: { me: ShellMe }) {
  const computador = useIsDesktop()
  return (
    <>
      {computador ? <InicioDesktop me={me} /> : <GestoraInicio me={me} />}
      <PortaDoOnboarding me={me} />
    </>
  )
}

/**
 * Conteúdo da rota `/` (gestora e recepcionista). A moldura (`AppShell`) já confirmou o papel e a mesma consulta
 * de sessão está em cache; aqui só escolhemos o layout.
 */
export function InicioPage() {
  const sessao = useShellMe()
  const estado = toReadState(sessao)
  return (
    <ReadStateView
      state={estado}
      onRetry={() => void sessao.refetch()}
      errorTitle="Não foi possível abrir o início"
      rows={3}
      className={estado.status === 'error' ? 'mx-auto mt-10 max-w-md' : undefined}
    >
      {(me) => <InicioDoPapel me={me} />}
    </ReadStateView>
  )
}
