'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { ReadStateView } from '@/components/v3'
import { OnboardingWizard } from '@/components/onboarding-wizard'
import { requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { GestoraInicio } from '@/features/gestora-mobile/gestora-inicio'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { InicioDesktop } from './inicio-desktop'

/**
 * Assistente inicial do salão (já existia no Início antigo): abre sobre a tela quando a gestora ainda não
 * terminou de cadastrar equipe, serviço e comissão. Erro na checagem nunca bloqueia o Início.
 */
function PortaDoOnboarding({ me }: { me: ShellMe }) {
  const queryClient = useQueryClient()
  const consulta = useQuery({
    queryKey: qk.inicio.onboarding(me.salonId),
    queryFn: ({ signal }) =>
      requestJson('/api/onboarding/status', (entrada) => (entrada as { completo?: unknown } | null)?.completo === false, { signal, cache: 'no-store' }),
    enabled: me.papel === 'gestor',
    retry: false,
  })
  if (consulta.data !== true) return null
  return <OnboardingWizard onComplete={() => void queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) })} />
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
  return (
    <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir o início" rows={3} className="mx-auto mt-10 max-w-md">
      {(me) => <InicioDoPapel me={me} />}
    </ReadStateView>
  )
}
