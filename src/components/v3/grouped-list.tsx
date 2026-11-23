import * as React from 'react'
import { AlertTriangleIcon, CheckIcon, ChevronRightIcon, ClockIcon, HelpCircleIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'
import { Tile } from './tile'

export type RowTone = 'purple' | 'coral' | 'warn' | 'ok' | 'neutral'

export interface GroupedRow {
  id: string
  tone?: RowTone
  icon?: React.ReactNode
  title: string
  subtitle?: string
  actionLabel?: string
  onAction?: () => void
  href?: string
}

export interface GroupedRowListProps {
  rows: GroupedRow[]
  emptyTitle?: string
  emptySubtitle?: string
  className?: string
}

const rowToneBg: Record<RowTone, string> = {
  purple: 'bg-purple-50 text-purple-ink',
  coral: 'bg-coral-50 text-coral-ink',
  warn: 'bg-amber-50 text-amber-ink',
  ok: 'bg-green-50 text-green-ink',
  neutral: 'bg-tile-2 text-ink-2',
}

/** Lista agrupada em cartão único (.grp) com divisores 0.5px e estado vazio positivo. */
export function GroupedRowList({
  rows,
  emptyTitle = 'Tudo em dia',
  emptySubtitle,
  className,
}: GroupedRowListProps) {
  if (rows.length === 0) {
    return (
      <Tile variant="solid" className={cn('flex items-center gap-3 p-4', className)}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-green-50 text-green-ink" aria-hidden="true">
          <CheckIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <b className="block text-body font-semibold text-ink">{emptyTitle}</b>
          {emptySubtitle ? <span className="block text-meta text-ink-2">{emptySubtitle}</span> : null}
        </div>
      </Tile>
    )
  }

  return (
    <Tile variant="solid" className={cn('p-0', className)}>
      <ul className="divide-y divide-hair">
        {rows.map((row) => {
          const tone = row.tone ?? 'neutral'
          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn('grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-4', rowToneBg[tone])}
              >
                {row.icon ?? <ClockIcon className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-body font-semibold text-ink">{row.title}</b>
                {row.subtitle ? <span className="block truncate text-meta text-ink-2">{row.subtitle}</span> : null}
              </span>
              {row.actionLabel ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-tile-2 px-3 py-1 text-label font-semibold text-ink">
                  {row.actionLabel}
                  <ChevronRightIcon className="size-3.5 text-ink-3" aria-hidden="true" />
                </span>
              ) : null}
            </>
          )

          return (
            <li key={row.id}>
              {row.href ? (
                <a href={row.href} className={cn('flex items-center gap-3 px-4 py-3 text-left hover:bg-ink/2', focusRing)}>
                  {body}
                </a>
              ) : row.onAction ? (
                <button type="button" onClick={row.onAction} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-ink/2', focusRing)}>
                  {body}
                </button>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </Tile>
  )
}

export type StepStatus = 'done' | 'current' | 'pending' | 'unsure'

export interface TimelineStep {
  id: string
  title: string
  subtitle?: string
  status: StepStatus
}

/** Linha do tempo de etapas (.steps) pós-fechamento ou operação. */
export function StepTimeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <Tile variant="solid" className={cn('p-4', className)}>
      <ol className="space-y-3">
        {steps.map((step, idx) => {
          const isLast = idx === steps.length - 1
          const dotStyle =
            step.status === 'done'
              ? 'bg-green-50 text-green-ink ring-green/25'
              : step.status === 'current'
                ? 'bg-coral-50 text-coral-ink ring-2 ring-coral/45'
                : step.status === 'unsure'
                  ? 'border border-dashed border-amber bg-amber-50 text-amber-ink'
                  : 'bg-tile-2 text-ink-3 ring-ink/10'

          return (
            <li key={step.id} className="relative flex items-start gap-3">
              <div className="relative flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={cn('grid size-7 shrink-0 place-items-center rounded-full ring-1 ring-inset', dotStyle)}
                >
                  {step.status === 'done' ? (
                    <CheckIcon className="size-3.5" />
                  ) : step.status === 'unsure' ? (
                    <HelpCircleIcon className="size-3.5" />
                  ) : (
                    <span className="size-2 rounded-full bg-current" />
                  )}
                </span>
                {!isLast ? <span aria-hidden="true" className="mt-1 h-4 w-px bg-hair" /> : null}
              </div>
              <div className="min-w-0 pt-0.5">
                <b className="block text-body-sm font-semibold text-ink">{step.title}</b>
                {step.subtitle ? <span className="block text-meta text-ink-2">{step.subtitle}</span> : null}
              </div>
            </li>
          )
        })}
      </ol>
    </Tile>
  )
}

export interface StatusBannerProps {
  tone: 'warn' | 'ok'
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  actionBusy?: boolean
  className?: string
}

/** Aviso neutro em vidro (.ban) onde a cor fica só no círculo do ícone. */
export function StatusBanner({
  tone,
  title,
  description,
  actionLabel,
  onAction,
  actionBusy,
  className,
}: StatusBannerProps) {
  const isWarn = tone === 'warn'
  return (
    <Tile
      variant="glass"
      role={isWarn ? 'status' : undefined}
      className={cn('flex items-center gap-3 p-3.5', className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full',
          isWarn ? 'bg-amber-50 text-amber-ink' : 'bg-green-50 text-green-ink',
        )}
      >
        {isWarn ? <AlertTriangleIcon className="size-4" /> : <CheckIcon className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-body font-semibold leading-snug text-ink">{title}</b>
        {description ? <span className="block truncate text-meta text-ink-2">{description}</span> : null}
      </div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          disabled={actionBusy}
          aria-busy={actionBusy}
          className={cn(
            'shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-label font-semibold text-white shadow-soft disabled:opacity-50',
            focusRing,
          )}
        >
          {actionBusy ? '...' : actionLabel}
        </button>
      ) : null}
    </Tile>
  )
}
