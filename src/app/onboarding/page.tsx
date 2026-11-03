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
  const estado = toReadState(sessao)
  // A moldura estreita vale só para erro/carregando; com a sessão pronta o assistente ocupa a tela toda.
  return (
    <ReadStateView state={estado} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir o primeiro acesso" rows={3} className={estado.status === 'error' || estado.status === 'loading' || estado.status === 'idle' ? 'mx-auto mt-16 max-w-md px-4' : undefined}>
      {(me) => <SoGestora me={me} />}
    </ReadStateView>
  )
}
