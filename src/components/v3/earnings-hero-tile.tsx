import * as React from 'react'
import { ArrowUpRightIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'
import { Money, type MoneyState } from './money'

export interface EarningsHeroTileProps {
  title: string
  value: number | null | undefined
  moneyState?: MoneyState
  doneCount?: number
  totalCount?: number
  pills?: string[]
  href?: string
  onOpenAction?: () => void
  openActionLabel?: string
  rightSlot?: React.ReactNode
  extraContent?: React.ReactNode
  state?: 'loading' | 'ready' | 'stale' | 'error'
  loadingLabel?: string
  errorMessage?: string
  onRetry?: () => void
  className?: string
}

/** Cartão de destaque em gradiente roxo→coral da profissional (`pro-01` e `pro-09`). */
export function EarningsHeroTile({
  title,
  value,
  moneyState,
  doneCount = 0,
  totalCount = 0,
  pills = [],
  href,
  onOpenAction,
  openActionLabel = 'Abrir detalhes',
  rightSlot,
  extraContent,
  state = 'ready',
  loadingLabel = 'Carregando ganhos de hoje…',
  errorMessage = 'Não foi possível carregar seus ganhos.',
  onRetry,
  className,
}: EarningsHeroTileProps) {
  const segments = Math.max(0, Math.min(20, totalCount))
  const resolvedMoneyState: MoneyState =
    moneyState ?? (state === 'stale' ? 'stale' : state === 'error' ? 'error' : 'normal')

  return (
    <section
      aria-label={title}
      data-slot="v3-earnings-hero"
      className={cn('glass-accent rounded-hero p-5 text-white shadow-lift', className)}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-body-lg font-medium text-white/95">{title}</span>
        {rightSlot ? (
          rightSlot
        ) : href ? (
          <a
            href={href}
            aria-label={openActionLabel}
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30',
              focusRing,
            )}
          >
            <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </a>
        ) : onOpenAction ? (
          <button
            type="button"
            onClick={onOpenAction}
            aria-label={openActionLabel}
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30',
              focusRing,
            )}
          >
            <ArrowUpRightIcon className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {state === 'loading' ? (
        <p role="status" aria-busy="true" className="mt-2.5 text-body-lg text-white/90">
          {loadingLabel}
        </p>
      ) : state === 'error' ? (
        <div role="alert" className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-body-sm text-white/95">
          <span>{errorMessage}</span>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className={cn('rounded-full bg-white/20 px-3 py-1 text-meta font-semibold text-white hover:bg-white/30', focusRing)}
            >
              Tentar de novo
            </button>
          ) : null}
        </div>
      ) : (
        <div className="mt-1.5 text-hero leading-none text-white">
          <Money value={value} state={resolvedMoneyState} className="text-hero text-white" />
        </div>
      )}

      {extraContent}

      {segments > 0 ? (
        <div className="mt-3.5 flex gap-1.5" aria-label={`${doneCount} de ${totalCount} atendimentos`}>
          {Array.from({ length: segments }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-all',
                i < doneCount ? 'bg-white' : 'bg-white/25',
              )}
            />
          ))}
        </div>
      ) : null}

      {pills.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {pills.map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-label font-medium text-white ring-1 ring-inset ring-white/32"
            >
              {pill}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  )
}
