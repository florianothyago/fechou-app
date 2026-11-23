'use client'

import * as React from 'react'
import { CloudOffIcon, RefreshCwIcon, SparklesIcon, WifiOffIcon } from 'lucide-react'

import type { ReadState } from '@/features/shared/feedback/read-state'
import { cn } from '@/lib/utils'
import { focusRing } from './focus'

export interface ReadStateEmpty {
  title: string
  description?: string
  icon?: React.ReactNode
  /** Ação opcional abaixo do texto (ex.: botão "Copiar link de reserva"). */
  action?: React.ReactNode
}

export interface ReadStateViewProps<T> {
  state: ReadState<T>
  /** Renderiza o dado quando há valor (`ready`, `refreshing` ou `stale`). */
  children: (value: T) => React.ReactNode
  /** Quando devolve `true` para um `ready`, mostra o vazio em vez de `children`. */
  isEmpty?: (value: T) => boolean
  empty?: ReadStateEmpty
  /** Chamado por "Tentar de novo". Sem ele, o botão não aparece. */
  onRetry?: () => void
  errorTitle?: string
  errorDescription?: string
  /** Quantidade de linhas do esqueleto. */
  rows?: number
  className?: string
}

/** Hora local de Brasília no formato `10:16`, para o selo de dado desatualizado. */
export function formatUpdatedAt(updatedAt: string): string {
  const date = new Date(updatedAt)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(date)
}

const stateBox = 'flex flex-col items-center gap-1.5 rounded-tile bg-tile/90 px-6 py-8 text-center shadow-lift ring-1 ring-inset ring-ink/7'
const iconCircle = 'mb-1.5 grid size-10 place-items-center rounded-full border border-ink/14 text-ink-2 [&_svg]:size-5'

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Carregando"
      data-slot="v3-read-state"
      data-state="loading"
      className="flex flex-col gap-3 rounded-tile bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <i className="size-10 shrink-0 animate-pulse rounded-full bg-tile-2 motion-reduce:animate-none" />
          <div className="flex flex-1 flex-col gap-2">
            <i className="h-3 w-3/5 animate-pulse rounded-full bg-tile-2 motion-reduce:animate-none" />
            <i className="h-2.5 w-2/5 animate-pulse rounded-full bg-tile-2 motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Selo "mostrando dados de 10:16": dado antigo continua visível, nunca vira R$ 0,00. */
export function StaleBanner({ updatedAt, className }: { updatedAt: string; className?: string }) {
  const time = formatUpdatedAt(updatedAt)
  return (
    <div
      role="status"
      data-slot="v3-stale-banner"
      className={cn('glass flex items-center gap-3 rounded-[22px] py-3 pr-3.5 pl-3.5', className)}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber/14 text-amber-ink">
        <CloudOffIcon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-body leading-tight font-semibold text-ink">
          {time ? `Mostrando dados de ${time}` : 'Mostrando dados antigos'}
        </b>
        <span className="text-xs text-ink-2">Sem conexão agora. Os números voltam a atualizar sozinhos.</span>
      </div>
    </div>
  )
}

/** `St` do lab: carregando (esqueleto), vazio, erro com "Tentar de novo" e desatualizado com selo. */
export function ReadStateView<T>({
  state,
  children,
  isEmpty,
  empty = { title: 'Nada por aqui ainda' },
  onRetry,
  errorTitle = 'Não foi possível carregar',
  errorDescription = 'Nada foi apagado. Confira a internet e tente de novo.',
  rows,
  className,
}: ReadStateViewProps<T>) {
  if (state.status === 'idle' || state.status === 'loading') {
    return <SkeletonRows rows={rows} />
  }

  if (state.status === 'error') {
    return (
      <div role="alert" data-slot="v3-read-state" data-state="error" className={cn(stateBox, className)}>
        <span className={iconCircle}>
          <WifiOffIcon aria-hidden="true" />
        </span>
        <b className="text-title-sm font-semibold text-ink">{errorTitle}</b>
        <span className="max-w-[28ch] text-body-sm text-ink-2">{errorDescription}</span>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className={cn(
              'mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink transition-transform active:scale-[.97]',
              focusRing,
            )}
          >
            <RefreshCwIcon className="size-[15px]" aria-hidden="true" />
            Tentar de novo
          </button>
        ) : null}
      </div>
    )
  }

  if (state.status === 'ready' && isEmpty?.(state.value)) {
    return (
      <div data-slot="v3-read-state" data-state="empty" className={cn(stateBox, className)}>
        <span className={iconCircle}>{empty.icon ?? <SparklesIcon aria-hidden="true" />}</span>
        <b className="text-title-sm font-semibold text-ink">{empty.title}</b>
        {empty.description ? <span className="max-w-[28ch] text-body-sm text-ink-2">{empty.description}</span> : null}
        {empty.action ? <div className="mt-2">{empty.action}</div> : null}
      </div>
    )
  }

  const stale = state.status === 'stale'
  return (
    <div
      data-slot="v3-read-state"
      data-state={state.status}
      aria-busy={state.status === 'refreshing' || undefined}
      className={cn(stale && 'flex flex-col gap-3', className)}
    >
      {stale ? <StaleBanner updatedAt={state.updatedAt} /> : null}
      {children(state.value)}
    </div>
  )
}
