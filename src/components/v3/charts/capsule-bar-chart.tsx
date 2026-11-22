import * as React from 'react'

import { cn } from '@/lib/utils'

export interface CapsuleBarItem {
  id: string
  label: string
  primaryValue: number
  secondaryValue?: number
  active?: boolean
  future?: boolean
  hideLabel?: boolean
  topLabel?: string
  tooltip?: string
  ariaLabel?: string
}

export interface CapsuleBarChartProps {
  mode: 'single' | 'paired'
  items: CapsuleBarItem[]
  ariaLabel?: string
  primaryLegend?: string
  secondaryLegend?: string
  compact?: boolean
  /** `aa`: texto secundário pequeno em `text-ink-2` (WCAG AA). Padrão `lab` mantém o `text-ink-3` do lab. */
  contrast?: 'lab' | 'aa'
  className?: string
}

/** Gráfico de cápsulas verticais arredondadas em trilhos translúcidos (`ref-05`, `ref-09`, `ref-10`). */
export function CapsuleBarChart({
  mode,
  items,
  ariaLabel = 'Gráfico em barras',
  primaryLegend,
  secondaryLegend,
  compact = false,
  contrast = 'lab',
  className,
}: CapsuleBarChartProps) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-body-sm text-ink-2">Sem dados no período</p>
  }

  const allValues = items.flatMap((it) => [
    Number.isFinite(it.primaryValue) ? Math.max(0, it.primaryValue) : 0,
    mode === 'paired' && Number.isFinite(it.secondaryValue) ? Math.max(0, it.secondaryValue ?? 0) : 0,
  ])
  const maxVal = Math.max(0, ...allValues)

  const heightPct = (val: number, future?: boolean) => {
    if (future) return 6
    const safe = Number.isFinite(val) ? Math.max(0, val) : 0
    if (safe <= 0 || maxVal <= 0) return 6
    return Math.max(10, Math.min(100, (safe / maxVal) * 100))
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <ul
        aria-label={ariaLabel}
        className={cn(
          'm-0 flex h-36 list-none items-end p-0',
          compact ? 'gap-0.5' : mode === 'paired' ? 'gap-2.5' : 'gap-2',
        )}
      >
        {items.map((item) => {
          const pH = heightPct(item.primaryValue, item.future)
          const sH = heightPct(item.secondaryValue ?? 0, item.future)

          return (
            <li
              key={item.id}
              title={item.tooltip ?? item.ariaLabel}
              aria-label={item.ariaLabel}
              data-hoje={item.active ? 'true' : undefined}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
            >
              {item.topLabel !== undefined ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-4 text-micro tabular-nums',
                    item.active ? 'font-semibold text-ink' : 'text-ink-2',
                  )}
                >
                  {item.future ? '' : item.topLabel}
                </span>
              ) : null}

              <div className="flex w-full flex-1 items-end justify-center gap-0.5" aria-hidden="true">
                <div
                  className={cn(
                    'flex h-full items-end overflow-hidden rounded-full bg-purple/10',
                    mode === 'paired' ? 'w-3' : compact ? 'w-full max-w-3' : 'w-full max-w-6',
                  )}
                >
                  <i
                    className={cn(
                      'block w-full rounded-full transition-all',
                      item.future
                        ? 'bg-ink/8'
                        : item.active
                          ? 'bg-purple-d shadow-soft'
                          : 'bg-purple/55',
                    )}
                    style={{ height: `${pH}%` }}
                  />
                </div>

                {mode === 'paired' ? (
                  <div className="flex h-full w-3 items-end overflow-hidden rounded-full bg-coral/12">
                    <i
                      className={cn(
                        'block w-full rounded-full transition-all',
                        item.active ? 'bg-coral-d' : 'bg-coral/65',
                      )}
                      style={{ height: `${sH}%` }}
                    />
                  </div>
                ) : null}
              </div>

              <span
                aria-hidden="true"
                className={cn(
                  'h-3.5 text-micro leading-none tabular-nums',
                  item.active ? 'font-semibold text-ink' : contrast === 'aa' ? 'text-ink-2' : 'text-ink-3',
                  item.hideLabel && 'invisible',
                )}
              >
                {item.label}
              </span>
            </li>
          )
        })}
      </ul>

      {primaryLegend || secondaryLegend ? (
        <div className="flex flex-wrap items-center gap-4 pt-1 text-micro text-ink-2">
          {primaryLegend ? (
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-purple-d" aria-hidden="true" />
              {primaryLegend}
            </span>
          ) : null}
          {secondaryLegend ? (
            <span className="inline-flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-coral" aria-hidden="true" />
              {secondaryLegend}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
