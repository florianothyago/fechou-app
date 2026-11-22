import * as React from 'react'

import { cn } from '@/lib/utils'
import { Avatar } from '../avatar'
import { DeltaBadge } from '../kpi-tile'

export interface ProfessionalPerfCardProps {
  name: string
  specialty?: string | null
  deltaPct?: number | null
  revenueFormatted: string
  ticketFormatted: string
  occupancyPct: number
  returnPct?: number | null
  /** `aa`: texto secundário pequeno em `text-ink-2` (WCAG AA). Padrão `lab` mantém o `text-ink-3` do lab. */
  contrast?: 'lab' | 'aa'
  className?: string
}

function DualRing({ pct, label, stroke }: { pct: number; label: string; stroke: string }) {
  const safe = Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : 0
  const sz = 44
  const r = 16
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg
        width={sz}
        height={sz}
        viewBox={`0 0 ${sz} ${sz}`}
        role="img"
        aria-label={`${label}: ${safe}%`}
      >
        <circle cx={22} cy={22} r={r} fill="none" stroke="var(--purple-100)" strokeWidth="4.5" />
        <circle
          cx={22}
          cy={22}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={`${(c * safe) / 100} ${c}`}
          transform="rotate(-90 22 22)"
        />
        <text x="50%" y="53%" textAnchor="middle" dominantBaseline="middle" className="fill-ink text-micro font-semibold tabular-nums">
          {safe}%
        </text>
      </svg>
      <span className="text-micro leading-tight text-ink-2">{label}</span>
    </div>
  )
}

/** Cartão de desempenho da profissional: nome completo, especialidade, Faturou/Ticket e 2 anéis. */
export function ProfessionalPerfCard({
  name,
  specialty,
  deltaPct,
  revenueFormatted,
  ticketFormatted,
  occupancyPct,
  returnPct,
  contrast = 'lab',
  className,
}: ProfessionalPerfCardProps) {
  const muted = contrast === 'aa' ? 'text-ink-2' : 'text-ink-3'
  return (
    <article
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-card bg-tile/75 p-3.5 ring-1 ring-inset ring-ink/8',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar nome={name} tamanho={36} />
          <div className="min-w-0">
            <b className="block text-body font-semibold leading-snug text-ink">{name}</b>
            {specialty ? <span className={cn('block truncate text-micro', muted)}>{specialty}</span> : null}
          </div>
        </div>
        {deltaPct !== undefined ? <DeltaBadge value={deltaPct} /> : null}
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className={cn('text-micro', muted)}>Faturou</dt>
          <dd className="text-body font-semibold text-ink tabular-nums">{revenueFormatted}</dd>
        </div>
        <div>
          <dt className={cn('text-micro', muted)}>Ticket</dt>
          <dd className="text-body font-medium text-ink tabular-nums">{ticketFormatted}</dd>
        </div>
      </dl>

      <div className="flex items-center justify-around gap-2 border-t border-hair pt-2.5">
        <DualRing pct={occupancyPct} label="ocupada" stroke="var(--purple-d)" />
        {returnPct !== undefined && returnPct !== null ? (
          <DualRing pct={returnPct} label="voltam" stroke="var(--purple)" />
        ) : null}
      </div>
    </article>
  )
}
