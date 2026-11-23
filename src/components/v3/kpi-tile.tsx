import * as React from 'react'
import { ArrowDownRightIcon, ArrowUpRightIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'
import { Money, type MoneyState } from './money'
import { Tile } from './tile'

export type KpiVisual =
  | { kind: 'sparkline'; points: number[] }
  | { kind: 'capsules'; points: number[] }
  | { kind: 'ring'; pct: number; label?: string }
  | { kind: 'segments'; done: number; total: number }
  | {
      kind: 'progress'
      currentPct: number
      forecastPct?: number
      leftLabel?: string
      rightLabel?: string
    }

export interface IconCircleProps {
  children: React.ReactNode
  inverse?: boolean
  className?: string
}

/** Círculo fino de ícone exclusivo de KPIs de topo e cartões Bento (.icirc). */
export function IconCircle({ children, inverse = false, className }: IconCircleProps) {
  return (
    <span
      data-slot="v3-icon-circle"
      aria-hidden="true"
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-inset [&_svg]:size-[17px] [&_svg]:stroke-[1.8]',
        inverse
          ? 'bg-white/18 text-white ring-white/35'
          : 'bg-tile/80 text-ink ring-ink/13',
        className,
      )}
    >
      {children}
    </span>
  )
}

export interface DeltaBadgeProps {
  value: number | null
  inverse?: boolean
  className?: string
}

/** Selo de variação percentual com seta e leitor de tela. */
export function DeltaBadge({ value, inverse = false, className }: DeltaBadgeProps) {
  if (value === null || !Number.isFinite(value)) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full px-2 py-0.5 text-caption font-semibold',
          inverse ? 'bg-white/18 text-white' : 'bg-tile-2 text-ink-2',
          className,
        )}
      >
        sem comparação
      </span>
    )
  }

  const rounded = Math.round(value * 10)
  const dir = rounded > 0 ? 'alta' : rounded < 0 ? 'queda' : null
  const abs = Math.abs(rounded / 10).toString().replace('.', ',')
  const text = rounded > 0 ? `+${abs}%` : rounded < 0 ? `−${abs}%` : '0%'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-caption font-semibold tabular-nums',
        inverse
          ? 'bg-white/22 text-white'
          : dir === 'alta'
            ? 'bg-green-50 text-green-ink'
            : dir === 'queda'
              ? 'bg-red-50 text-red-ink'
              : 'bg-tile-2 text-ink-2',
        className,
      )}
    >
      {dir === 'alta' && <ArrowUpRightIcon className="size-3" aria-hidden="true" />}
      {dir === 'queda' && <ArrowDownRightIcon className="size-3" aria-hidden="true" />}
      {dir ? <span className="sr-only">{dir === 'alta' ? 'alta de' : 'queda de'}</span> : null}
      {text}
    </span>
  )
}

function buildSparklinePath(points: number[], w: number, h: number): { line: string; area: string } {
  const clean = points.length >= 2 ? points : points.length === 1 ? [points[0], points[0]] : [0, 0]
  const finite = clean.map((n) => (Number.isFinite(n) ? n : 0))
  const min = Math.min(...finite)
  const max = Math.max(...finite)
  const span = max - min || 1
  const coords = finite.map((v, i) => ({
    x: (i / Math.max(1, finite.length - 1)) * w,
    y: 4 + (1 - (v - min) / span) * (h - 8),
  }))

  let line = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)]
    const p1 = coords[i]
    const p2 = coords[i + 1]
    const p3 = coords[Math.min(coords.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    line += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  const last = coords[coords.length - 1]
  const area = `${line} L${last.x.toFixed(1)},${h} L0,${h} Z`
  return { line, area }
}

function MiniCapsules({ points }: { points: number[] }) {
  const list = points.length > 0 ? points : [0, 0, 0, 0]
  const max = Math.max(0, ...list.map((v) => (Number.isFinite(v) ? Math.max(0, v) : 0)))
  return (
    <div aria-hidden="true" className="flex h-10 items-end gap-1">
      {list.map((v, i) => {
        const safe = Number.isFinite(v) && max > 0 ? Math.max(14, Math.min(100, (Math.max(0, v) / max) * 100)) : 14
        const isLast = i === list.length - 1
        return (
          <span key={i} className="flex h-full w-2 items-end overflow-hidden rounded-full bg-purple/12">
            <i
              className={cn('block w-full rounded-full', isLast ? 'bg-purple-d' : 'bg-purple/45')}
              style={{ height: `${safe}%` }}
            />
          </span>
        )
      })}
    </div>
  )
}

function MiniRing({ pct }: { pct: number }) {
  const safe = Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : 0
  const sz = 40
  const r = 15
  const c = 2 * Math.PI * r
  return (
    <svg width={sz} height={sz} viewBox={`0 0 ${sz} ${sz}`} aria-hidden="true" className="shrink-0">
      <circle cx={20} cy={20} r={r} fill="none" stroke="var(--purple-100)" strokeWidth="4.5" />
      <circle
        cx={20}
        cy={20}
        r={r}
        fill="none"
        stroke="var(--purple-d)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={`${(c * safe) / 100} ${c}`}
        transform="rotate(-90 20 20)"
      />
    </svg>
  )
}

export interface KpiTileProps {
  icon: React.ReactNode
  label: string
  moneyValue?: number | null
  moneyState?: MoneyState
  moneyPrecision?: 'cents' | 'integer'
  displayValue?: string
  negative?: boolean
  variant?: 'default' | 'accent'
  delta?: number | null
  deltaComparison?: string
  badge?: string
  subtitle?: React.ReactNode
  rightHeader?: React.ReactNode
  extraFooter?: React.ReactNode
  visual?: KpiVisual
  onClick?: () => void
  className?: string
}

/** Cartão de indicador de topo (Direção 1 Fintech Clean Editorial). */
export function KpiTile({
  icon,
  label,
  moneyValue,
  moneyState,
  moneyPrecision = 'cents',
  displayValue,
  negative = false,
  variant = 'default',
  delta,
  deltaComparison,
  badge,
  subtitle,
  rightHeader,
  extraFooter,
  visual,
  onClick,
  className,
}: KpiTileProps) {
  const isAccent = variant === 'accent'
  const sparkId = React.useId()
  const spark = visual?.kind === 'sparkline' ? buildSparklinePath(visual.points, 200, 32) : null

  const content = (
    <div className="flex h-full min-w-0 flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <IconCircle inverse={isAccent}>{icon}</IconCircle>
        <div className="flex min-w-0 items-center gap-1.5">
          {badge ? (
            <span
              className={cn(
                'truncate rounded-full px-2 py-0.5 text-micro font-medium',
                isAccent ? 'bg-white/20 text-white' : 'bg-tile-2 text-ink-2',
              )}
            >
              {badge}
            </span>
          ) : null}
          {delta !== undefined ? <DeltaBadge value={delta} inverse={isAccent} /> : null}
          {rightHeader}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-body-sm font-medium', isAccent ? 'text-white/90' : 'text-ink-2')}>
            {label}
          </p>
          <div className="mt-0.5 flex items-baseline">
            {displayValue !== undefined ? (
              <b
                className={cn(
                  'block truncate text-display-sm leading-none font-light tracking-[-0.04em] tabular-nums',
                  isAccent ? 'text-white' : negative ? 'text-red-ink' : 'text-ink',
                )}
              >
                {displayValue}
              </b>
            ) : (
              <Money
                value={moneyValue ?? null}
                state={moneyState}
                precision={moneyPrecision}
                className={cn(
                  'text-display-sm leading-none',
                  isAccent ? 'text-white' : negative ? 'text-red-ink' : 'text-ink',
                )}
              />
            )}
          </div>
          {subtitle ? (
            <p className={cn('mt-1 truncate text-caption', isAccent ? 'text-white/85' : 'text-ink-2')}>
              {subtitle}
            </p>
          ) : null}
          {deltaComparison && delta !== undefined && delta !== null ? (
            <p className={cn('mt-0.5 truncate text-micro', isAccent ? 'text-white/80' : 'text-ink-3')}>
              {deltaComparison}
            </p>
          ) : null}
        </div>

        {visual?.kind === 'capsules' ? <MiniCapsules points={visual.points} /> : null}
        {visual?.kind === 'ring' ? <MiniRing pct={visual.pct} /> : null}
      </div>

      {visual?.kind === 'segments' && visual.total > 0 ? (
        <div className="flex gap-1" aria-hidden="true">
          {Array.from({ length: Math.min(12, visual.total) }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                i < visual.done ? (isAccent ? 'bg-white' : 'bg-purple-d') : isAccent ? 'bg-white/25' : 'bg-ink/10',
              )}
            />
          ))}
        </div>
      ) : null}

      {visual?.kind === 'progress' ? (
        <div className="mt-1 space-y-1.5">
          <div
            className={cn(
              'relative h-2 overflow-hidden rounded-full',
              isAccent ? 'bg-white/25' : 'bg-ink/8',
            )}
            role="img"
            aria-label={[visual.leftLabel, visual.rightLabel].filter(Boolean).join(' · ') || label}
          >
            <i
              className={cn('block h-full rounded-full', isAccent ? 'bg-white' : 'bg-purple-d')}
              style={{ width: `${Math.max(0, Math.min(100, Number.isFinite(visual.currentPct) ? visual.currentPct : 0))}%` }}
            />
            {visual.forecastPct !== undefined ? (
              <s
                className={cn(
                  'absolute top-0 h-full rounded-r-full',
                  isAccent ? 'bg-white/45' : 'bg-purple/35',
                )}
                style={{
                  left: `${Math.max(0, Math.min(100, Number.isFinite(visual.currentPct) ? visual.currentPct : 0))}%`,
                  width: `${Math.max(
                    0,
                    Math.min(
                      100 - Math.max(0, Math.min(100, visual.currentPct)),
                      (Number.isFinite(visual.forecastPct) ? visual.forecastPct : 0) - Math.max(0, visual.currentPct),
                    ),
                  )}%`,
                }}
              />
            ) : null}
          </div>
          {visual.leftLabel || visual.rightLabel ? (
            <div
              className={cn(
                'flex items-center justify-between gap-2 text-micro tabular-nums',
                isAccent ? 'text-white/90' : 'text-ink-2',
              )}
            >
              <span className="truncate">{visual.leftLabel}</span>
              <span className="shrink-0 font-semibold">{visual.rightLabel}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {extraFooter}

      {spark ? (
        <svg viewBox="0 0 200 32" preserveAspectRatio="none" aria-hidden="true" className="-mx-1 -mb-1 h-7 w-[calc(100%+0.5rem)]">
          <defs>
            <linearGradient id={sparkId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--purple-d)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--purple-d)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={spark.area} fill={`url(#${sparkId})`} />
          <path d={spark.line} fill="none" stroke="var(--purple-d)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : null}
    </div>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'relative min-h-[144px] w-full overflow-hidden rounded-tile p-4 text-left transition-transform active:scale-[0.99]',
          isAccent ? 'glass-accent text-white' : 'glass',
          focusRing,
          className,
        )}
      >
        {content}
      </button>
    )
  }

  return (
    <Tile
      variant={isAccent ? 'accent' : 'glass'}
      className={cn('min-h-[144px]', className)}
    >
      {content}
    </Tile>
  )
}
