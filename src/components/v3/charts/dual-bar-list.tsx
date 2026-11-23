import * as React from 'react'

import { cn } from '@/lib/utils'

export type BarListTone = 'purple' | 'coral' | 'amber'

export interface DualBarItem {
  id: string
  label: string
  subtitle?: string
  grossValue: number
  formattedGross: string
  netSalonValue?: number
  netSalonLabel?: string
  sharePct?: number | null
  tone?: BarListTone
}

export interface DualBarListProps {
  items: DualBarItem[]
  footerLeft?: string
  footerRight?: string
  extraNotice?: string | null
  emptyMessage?: string
  /** `aa`: texto secundário pequeno em `text-ink-2` (WCAG AA). Padrão `lab` mantém o `text-ink-3` do lab. */
  contrast?: 'lab' | 'aa'
  className?: string
}

const simpleFill: Record<BarListTone, string> = {
  purple: 'bg-purple-d',
  coral: 'bg-coral',
  amber: 'bg-amber',
}

/** Lista de ranking com barra dupla (bruto vs ganho líquido do salão) ou barra simples proporcional. */
export function DualBarList({
  items,
  footerLeft,
  footerRight,
  extraNotice,
  emptyMessage = 'Nenhum item neste período',
  contrast = 'lab',
  className,
}: DualBarListProps) {
  const muted = contrast === 'aa' ? 'text-ink-2' : 'text-ink-3'
  if (items.length === 0) {
    return <p className="py-6 text-center text-body-sm text-ink-2">{emptyMessage}</p>
  }

  const maxGross = Math.max(1, ...items.map((item) => (Number.isFinite(item.grossValue) ? Math.max(0, item.grossValue) : 0)))

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {items.map((item) => {
          const safeGross = Number.isFinite(item.grossValue) ? Math.max(0, item.grossValue) : 0
          const grossPct = safeGross > 0 ? Math.max(3, Math.min(100, (safeGross / maxGross) * 100)) : 0
          const hasDual = item.netSalonValue !== undefined && Number.isFinite(item.netSalonValue)
          const safeNet = hasDual ? Math.max(0, Math.min(safeGross, item.netSalonValue as number)) : 0
          const netPct = hasDual && safeNet > 0 ? Math.max(2, Math.min(grossPct, (safeNet / maxGross) * 100)) : 0
          const tone = item.tone ?? 'purple'

          return (
            <li key={item.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2 text-body-sm">
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate font-medium text-ink" title={item.label}>
                    {item.label}
                  </span>
                  {item.subtitle ? <span className={cn('shrink-0 text-meta', muted)}>{item.subtitle}</span> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                  {item.netSalonLabel ? (
                    <span className="rounded-full bg-purple-50 px-2 py-0.5 text-micro font-semibold text-purple-ink ring-1 ring-inset ring-purple-100">
                      {item.netSalonLabel}
                    </span>
                  ) : null}
                  <b className="font-semibold text-ink">{item.formattedGross}</b>
                  {item.sharePct !== undefined && item.sharePct !== null ? (
                    <span className={cn('text-micro', muted)}>{Math.round(item.sharePct)}%</span>
                  ) : null}
                </div>
              </div>

              <div className="relative h-2 w-full overflow-hidden rounded-full bg-ink/6" aria-hidden="true">
                {hasDual ? (
                  <>
                    <i className="block h-full rounded-full bg-purple-100" style={{ width: `${grossPct}%` }} />
                    <i className="absolute top-0 left-0 block h-full rounded-full bg-purple-d" style={{ width: `${netPct}%` }} />
                  </>
                ) : (
                  <i className={cn('block h-full rounded-full', simpleFill[tone])} style={{ width: `${grossPct}%` }} />
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {extraNotice ? <p className="text-meta text-ink-2">{extraNotice}</p> : null}

      {footerLeft || footerRight ? (
        <div className="flex items-center justify-between gap-2 border-t border-hair pt-2.5 text-meta">
          <span className="truncate text-ink-2">{footerLeft}</span>
          {footerRight ? <b className="shrink-0 font-semibold text-ink tabular-nums">{footerRight}</b> : null}
        </div>
      ) : null}
    </div>
  )
}
