import * as React from 'react'

import { cn } from '@/lib/utils'
import { Money, formatBRL, splitMoney } from '../money'

export type SplitArcTone = 'purple-light' | 'coral' | 'purple-dark'

export interface RevenueSplitItem {
  id: string
  label: string
  value: number
  pct: number
  tone: SplitArcTone
  includeInArc?: boolean
}

export interface RevenueSplitArcProps {
  netValue: number
  marginPct: number | null
  grossValue: number
  items: RevenueSplitItem[]
  centerLabel?: string
  precision?: 'cents' | 'integer'
  /** `aa`: texto secundário pequeno em `text-ink-2` (WCAG AA). Padrão `lab` mantém o `text-ink-3` do lab. */
  contrast?: 'lab' | 'aa'
  className?: string
}

function formatSplitValue(value: number, precision: 'cents' | 'integer') {
  if (precision === 'integer') {
    const { negative, integer } = splitMoney(Math.round(value))
    return `${negative ? '−' : ''}R$ ${integer}`
  }
  return formatBRL(value).replace(/,00$/, '')
}

const strokeVar: Record<SplitArcTone, string> = {
  'purple-light': 'var(--purple-100)',
  coral: 'var(--coral)',
  'purple-dark': 'var(--purple-d)',
}

const dotClass: Record<SplitArcTone, string> = {
  'purple-light': 'bg-purple-100 ring-1 ring-purple/30',
  coral: 'bg-coral',
  'purple-dark': 'bg-purple-d',
}

function buildSplitSegments(items: RevenueSplitItem[], grossValue: number, arcLen: number) {
  const positiveItems = items.filter((item) => item.includeInArc !== false && item.value > 0 && grossValue > 0)
  const totalShown = positiveItems.reduce((sum, item) => sum + item.value, 0) || 1
  const gap = positiveItems.length > 1 ? 4 : 0
  return positiveItems.reduce<{ list: Array<RevenueSplitItem & { segLen: number; dashOffset: number }>; offset: number }>(
    (acc, item) => {
      const rawLen = (item.value / totalShown) * arcLen
      const segLen = Math.max(4, rawLen - gap)
      acc.list.push({ ...item, segLen, dashOffset: -acc.offset })
      acc.offset += rawLen
      return acc
    },
    { list: [], offset: 0 },
  ).list
}

/** Medidor meia-lua (180°) com divisão da receita e 3 linhas separadas por fio 0.5px. */
export function RevenueSplitArc({
  netValue,
  marginPct,
  grossValue,
  items,
  centerLabel = 'Sobrou pro salão',
  precision = 'cents',
  contrast = 'lab',
  className,
}: RevenueSplitArcProps) {
  const muted = contrast === 'aa' ? 'text-ink-2' : 'text-ink-3'
  const radius = 84
  const arcLen = Math.PI * radius
  const segments = buildSplitSegments(items, grossValue, arcLen)

  const formattedMargin =
    marginPct !== null && Number.isFinite(marginPct)
      ? `${marginPct.toFixed(1).replace('.', ',')}%`
      : null

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="relative mx-auto w-full max-w-[230px]">
        <svg viewBox="0 0 220 120" className="block h-auto w-full" aria-hidden="true">
          <path
            d="M 26 106 A 84 84 0 0 1 194 106"
            fill="none"
            stroke="var(--ink)"
            strokeOpacity="0.06"
            strokeWidth="14"
            strokeLinecap="round"
          />
          {segments.map((seg) => (
            <path
              key={seg.id}
              d="M 26 106 A 84 84 0 0 1 194 106"
              fill="none"
              stroke={strokeVar[seg.tone]}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${seg.segLen.toFixed(1)} ${arcLen.toFixed(1)}`}
              strokeDashoffset={seg.dashOffset.toFixed(1)}
            />
          ))}
        </svg>

        <div className="flex flex-col items-center text-center -mt-9">
          <span className={cn('text-micro', muted)}>{centerLabel}</span>
          <Money
            value={netValue}
            precision={precision}
            className={cn('mt-0.5 text-display-sm leading-none', netValue < 0 ? 'text-red-ink' : 'text-ink')}
          />
          {formattedMargin ? (
            <span className="mt-1 text-caption font-medium text-purple-ink tabular-nums">
              margem líquida de {formattedMargin}
            </span>
          ) : null}
        </div>
      </div>

      {items.length > 0 ? (
        <dl className="mt-4 divide-y divide-hair border-t border-hair">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-body-sm">
              <dt className="flex min-w-0 items-center gap-2 text-ink-2">
                <i className={cn('size-2.5 shrink-0 rounded-full', dotClass[item.tone])} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </dt>
              <dd className="flex shrink-0 items-baseline gap-1.5 font-medium text-ink tabular-nums">
                <span>{formatSplitValue(item.value, precision)}</span>
                {grossValue > 0 && Number.isFinite(item.pct) ? (
                  <span className={cn('text-micro', muted)}>
                    {item.pct.toFixed(0)}%
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  )
}
