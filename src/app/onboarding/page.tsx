'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { ReadStateView } from '@/components/v3'
import { OnboardingGestora } from '@/features/onboarding/onboarding-gestora'
import { toReadState } from '@/features/shared/query'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'

/** Só a gestora cria o salão; outro papel volta para a própria tela inicial. */
function SoGestora({ me }: { me: ShellMe }) {
  const router = useRouter()
  const gestora = me.papel === 'gestor'
  useEffect(() => {
    if (!gestora) router.replace(me.papel === 'profissional' ? '/profissional' : '/')
  }, [gestora, me.papel, router])
  return gestora ? <OnboardingGestora salonId={me.salonId} /> : null
}

export default function OnboardingPage() {
  const sessao = useShellMe()
  return (
    <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir o primeiro acesso" rows={3} className="mx-auto mt-16 max-w-md px-4">
      {(me) => <SoGestora me={me} />}
    </ReadStateView>
  )
}
