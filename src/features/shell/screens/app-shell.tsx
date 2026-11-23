'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import posthog from 'posthog-js'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { HttpError } from '@/features/shared/http/request-json'
import { LiveEventsProvider } from '@/features/shared/live'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { ehTelaComMoldura, papelPodeVer } from '../model/access'
import { BarraLateral } from '../components/desktop-sidebar'
import { BarraInferior, FaixaDoTopo } from '../components/mobile-nav'
import { SemAcesso } from '../components/no-access'
import { useShellMe, type ShellMe } from '../hooks/shell-session'
import { useIsDesktop } from '../hooks/use-is-desktop'

/**
 * A ProfissionalNav antiga (`components/profissional-nav`) ainda é montada pelas páginas do portal.
 * Enquanto elas não forem migradas (UI-0x), esconde só ela, para não aparecerem duas barras.
 */
const ESCONDE_BARRA_ANTIGA = 'nav[aria-label="Navegacao do portal profissional"]{display:none!important}'
const posthogEnabled = Boolean(
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST,
)

function Moldura({ me, pathname, children }: { me: ShellMe; pathname: string; children: ReactNode }) {
  const computador = useIsDesktop()

  useEffect(() => {
    if (!posthogEnabled) return
    posthog.identify(me.id, {
      email: me.email,
      name: me.nome,
      role: me.papel,
    })
  }, [me.email, me.id, me.nome, me.papel])
  const lateral = computador && me.papel !== 'profissional'
  const permitido = papelPodeVer(me.papel, pathname)

  return (
    <LiveEventsProvider salaoId={me.salonId}>
      <a
        href="#conteudo"
        className={cn(
          'sr-only fixed top-2 left-2 z-[60] rounded-full bg-ink px-4 py-2 text-sm text-white focus:not-sr-only',
          focusRing,
        )}
      >
        Pular para o conteúdo
      </a>
      {lateral ? (
        <BarraLateral papel={me.papel} nome={me.nome} userId={me.id} pathname={pathname} salaoId={me.salonId} />
      ) : (
        <>
          <FaixaDoTopo papel={me.papel} pathname={pathname} salaoId={me.salonId} userId={me.id} nome={me.nome} />
          <BarraInferior papel={me.papel} pathname={pathname} />
        </>
      )}
      {me.papel === 'profissional' ? <style>{ESCONDE_BARRA_ANTIGA}</style> : null}
      <div
        id="conteudo"
        className={cn(
          lateral
            ? 'pl-[84px]'
            : 'mx-auto w-full max-w-[430px] px-[18px] pt-2 pb-[130px]',
        )}
      >
        {permitido ? children : <SemAcesso papel={me.papel} />}
      </div>
    </LiveEventsProvider>
  )
}

function SessaoExpirada() {
  return (
    <main data-slot="shell-session-expired" className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-2 px-6 text-center">
      <h1 className="text-title-lg font-semibold tracking-[-0.015em] text-ink">Sua sessão expirou</h1>
      <p className="text-body text-ink-2">Entre de novo para continuar.</p>
      <a
        href="/login"
        className={cn('mt-3 inline-flex min-h-11 items-center rounded-full bg-action px-5 text-body-lg font-semibold text-white', focusRing)}
      >
        Entrar
      </a>
    </main>
  )
}

function MolduraAutenticada({ pathname, children }: { pathname: string; children: ReactNode }) {
  const consulta = useShellMe()
  const computador = useIsDesktop()
  const estado = toReadState(consulta)

  if (estado.status === 'error' && estado.error instanceof HttpError && estado.error.kind === 'unauthenticated') {
    return <SessaoExpirada />
  }

  // Antes de saber o papel, reserva o espaço da barra lateral para a tela não pular quando ela chegar.
  const reservaLateral = computador && !pathname.startsWith('/profissional')

  return (
    <div className={cn(reservaLateral && !('value' in estado) && 'pl-[84px]')}>
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível abrir o app"
        rows={3}
        className={estado.status === 'error' ? 'mx-auto mt-10 max-w-md' : undefined}
      >
        {(me) => (
          <Moldura me={me} pathname={pathname}>
            {children}
          </Moldura>
        )}
      </ReadStateView>
    </div>
  )
}

/**
 * Moldura do app autenticado, montada no layout raiz. Só as telas listadas em `access.ts` ganham moldura;
 * login, convite, onboarding, reserva pública e `/dev/*` passam direto. Dentro dela, a página atual continua
 * exatamente como era: o conteúdo só é montado depois de `GET /api/auth/me` confirmar o papel, e para um papel
 * sem permissão aparece "sem acesso" no lugar.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/'
  if (!ehTelaComMoldura(pathname)) return <>{children}</>
  return <MolduraAutenticada pathname={pathname}>{children}</MolduraAutenticada>
}
