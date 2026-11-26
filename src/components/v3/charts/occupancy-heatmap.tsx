import * as React from 'react'

import { cn } from '@/lib/utils'
import { focusRing } from '../focus'

export interface HeatmapDay {
  dia: number
  nome: string
}

export interface IdleWindowInfo {
  label: string
  potentialFormatted?: string | null
}

export interface OccupancyHeatmapProps {
  days: HeatmapDay[]
  hours: number[]
  maxPct: number
  getValue: (dia: number, hora: number) => number | null
  isIdleCell?: (dia: number, hora: number) => boolean
  idleWindow?: IdleWindowInfo | null
  actionLabel?: string
  onAction?: () => void
  actionHref?: string
  emptyMessage?: string
  /** `aa`: legenda em `text-ink-2` e selo do potencial em `text-ink` sobre `bg-coral-50` (WCAG AA). Padrão `lab` mantém as cores do lab. */
  contrast?: 'lab' | 'aa'
  className?: string
}

function rampIndex(pct: number, maxPct: number): number {
  const safeMax = Number.isFinite(maxPct) && maxPct > 0 ? maxPct : 100
  const safePct = Math.max(0, Math.min(100, Math.round(pct)))
  if (safeMax <= 0) return 1
  return Math.min(7, 1 + Math.floor(((safePct / safeMax) * 100) / (100 / 7)))
}

/** Grade de ocupação dia × hora com 7 tons sequenciais, destaque da janela ociosa e rodapé 0.5px. */
export function OccupancyHeatmap({
  days,
  hours,
  maxPct,
  getValue,
  isIdleCell,
  idleWindow,
  actionLabel,
  onAction,
  actionHref,
  emptyMessage = 'Sem horários de funcionamento no período',
  contrast = 'lab',
  className,
}: OccupancyHeatmapProps) {
  if (days.length === 0 || hours.length === 0) {
    return <p className="py-8 text-center text-body-sm text-ink-2">{emptyMessage}</p>
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="overflow-x-auto">
        <table
          className="w-full border-separate border-spacing-1 text-micro"
          aria-label="Ocupação da agenda por dia e hora"
        >
          <thead>
            <tr>
              <th scope="col" className="sr-only">Dia</th>
              {hours.map((h) => (
                <th key={h} scope="col" className="font-medium text-ink-2 tabular-nums">
                  {h}h
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.dia}>
                <th scope="row" className="pr-1.5 text-left font-medium text-ink-2">
                  {d.nome}
                </th>
                {hours.map((h) => {
                  const val = getValue(d.dia, h)
                  const idle = val !== null && (isIdleCell?.(d.dia, h) ?? false)
                  const label = val === null ? `${d.nome} ${h}h: fechado` : `${d.nome} ${h}h: ${val}% ocupado`

                  return (
                    <td
                      key={h}
                      title={label}
                      aria-label={label}
                      className={cn(
                        'h-6 min-w-6 rounded-md transition-colors',
                        idle && 'ring-2 ring-coral-d ring-offset-1',
                      )}
                      style={{
                        background:
                          val === null ? 'transparent' : `var(--chart-seq-${rampIndex(val, maxPct)})`,
                      }}
                    />
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={cn('flex flex-wrap items-center justify-between gap-2 text-micro', contrast === 'aa' ? 'text-ink-2' : 'text-ink-3')}>
        <span className="inline-flex items-center gap-1.5">
          <span>menos ocupado</span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7].map((step) => (
              <i
                key={step}
                className="size-2.5 rounded-sm"
                style={{ background: `var(--chart-seq-${step})` }}
              />
            ))}
          </span>
          <span>mais ocupado</span>
        </span>
      </div>

      {idleWindow || actionLabel ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-2.5 text-meta">
          <div className="flex min-w-0 items-center gap-2">
            {idleWindow ? (
              <span className="truncate text-ink-2">
                Janela ociosa: <b className="font-medium text-ink">{idleWindow.label}</b>
              </span>
            ) : null}
            {idleWindow?.potentialFormatted ? (
              <span className={cn('shrink-0 rounded-full bg-coral-50 px-2 py-0.5 text-micro font-semibold tabular-nums', contrast === 'aa' ? 'text-ink' : 'text-coral-ink')}>
                {idleWindow.potentialFormatted}
              </span>
            ) : null}
          </div>

          {actionLabel ? (
            actionHref ? (
              <a href={actionHref} className={cn('shrink-0 rounded font-semibold text-purple-ink hover:underline', focusRing)}>
                {actionLabel}
              </a>
            ) : onAction ? (
              <button type="button" onClick={onAction} className={cn('shrink-0 rounded font-semibold text-purple-ink hover:underline', focusRing)}>
                {actionLabel}
              </button>
            ) : null
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
