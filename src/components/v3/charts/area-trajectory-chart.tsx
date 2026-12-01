import * as React from 'react'

import { cn } from '@/lib/utils'
import { formatBRL } from '../money'

export interface TrajectoryPoint {
  day: number
  value: number
  dateLabel?: string
}

export interface AreaTrajectoryChartProps {
  totalDays: number
  current: TrajectoryPoint[]
  forecast?: TrajectoryPoint[]
  previous?: TrajectoryPoint[]
  meta?: number | null
  todayBadgeLabel?: string
  ariaLabel?: string
  emptyMessage?: string
  className?: string
}

const W = 620
const H = 220
const PAD_L = 44
const PAD_R = 18
const PAD_T = 26
const PAD_B = 26

function formatCompact(v: number): string {
  const s = v < 0 ? '−' : ''
  const a = Math.abs(v)
  const fmt = (n: number, c: number) => n.toFixed(c).replace('.', ',').replace(/,0$/, '')
  if (a >= 1_000_000) return `${s}${fmt(a / 1_000_000, 1)} mi`
  if (a >= 1000) return `${s}${fmt(a / 1000, a >= 10_000 ? 0 : 1)} mil`
  return `${s}${Math.round(a)}`
}

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) return `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`
  let d = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)]
    const p1 = coords[i]
    const p2 = coords[i + 1]
    const p3 = coords[Math.min(coords.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`
  }
  return d
}

function buildLinearScale(values: number[]): { min: number; max: number; ticks: number[] } {
  const clean = values.filter(Number.isFinite)
  const hi = Math.max(100, ...clean, 0)
  const stepRaw = hi / 3
  const mag = 10 ** Math.floor(Math.log10(Math.max(1, stepRaw)))
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= stepRaw) ?? stepRaw) || 1
  const max = Math.ceil(hi / step) * step || step
  const ticks = [0, step, step * 2, max].filter((v, i, arr) => v <= max && arr.indexOf(v) === i)
  return { min: 0, max, ticks }
}

/** Gráfico de trajetória acumulada com matriz pontilhada, pílula lavanda e tooltip sob foco/hover. */
export function AreaTrajectoryChart({
  totalDays,
  current,
  forecast = [],
  previous = [],
  meta = null,
  todayBadgeLabel,
  ariaLabel,
  emptyMessage = 'Nenhum atendimento finalizado neste período',
  className,
}: AreaTrajectoryChartProps) {
  const uid = React.useId()
  const dotId = `dot-${uid}`
  const gradId = `grad-${uid}`
  const [activeIdx, setActiveIdx] = React.useState<number | null>(null)

  const hasData = current.some((p) => p.value > 0) || forecast.some((p) => p.value > 0)
  if (!hasData && current.length === 0) {
    return <p className="py-10 text-center text-body-sm text-ink-2">{emptyMessage}</p>
  }

  const withinDays = <T extends { day: number }>(pts: T[]) => pts.filter((p) => p.day >= 1 && p.day <= totalDays)
  const boundedCurrent = withinDays(current)
  const boundedForecast = withinDays(forecast)
  const boundedPrevious = withinDays(previous)

  const allValues = [
    ...boundedCurrent.map((p) => p.value),
    ...boundedForecast.map((p) => p.value),
    ...boundedPrevious.map((p) => p.value),
    meta ?? 0,
  ]
  const { min, max, ticks } = buildLinearScale(allValues)
  const spanDays = Math.max(1, totalDays - 1)
  const toX = (day: number) => PAD_L + ((Math.max(1, day) - 1) / spanDays) * (W - PAD_L - PAD_R)
  const toY = (val: number) => PAD_T + (1 - Math.max(0, (val - min) / (max - min || 1))) * (H - PAD_T - PAD_B)

  const curCoords = boundedCurrent.map((p) => ({ ...p, x: toX(p.day), y: toY(p.value) }))
  const prevCoords = boundedPrevious.map((p) => ({ ...p, x: toX(p.day), y: toY(p.value) }))
  const fcCoords = boundedForecast.map((p) => ({ ...p, x: toX(p.day), y: toY(p.value) }))

  const curLine = buildSmoothPath(curCoords)
  const prevLine = buildSmoothPath(prevCoords)
  const fcLine = buildSmoothPath(fcCoords)
  const baseY = toY(0)
  const areaPath =
    curCoords.length >= 2
      ? `${curLine} L${curCoords[curCoords.length - 1].x.toFixed(1)},${baseY.toFixed(1)} L${curCoords[0].x.toFixed(1)},${baseY.toFixed(1)} Z`
      : ''

  const todayPoint = curCoords[curCoords.length - 1]
  const activePoint = activeIdx !== null ? curCoords[activeIdx] ?? null : null
  const prevAtDay = activePoint ? previous.find((p) => p.day === activePoint.day)?.value : undefined

  const defaultAriaLabel =
    ariaLabel ??
    (todayPoint
      ? `Faturamento acumulado de ${formatBRL(todayPoint.value)} até o dia ${todayPoint.day}`
      : 'Gráfico de faturamento acumulado')

  const badgeText = todayBadgeLabel ?? (todayPoint ? formatBRL(todayPoint.value) : '')
  const badgeW = Math.max(78, badgeText.length * 7.2 + 20)
  const badgeX = todayPoint ? Math.max(PAD_L, Math.min(W - PAD_R - badgeW, todayPoint.x - badgeW / 2)) : 0
  const badgeY = todayPoint ? Math.max(4, todayPoint.y - 34) : 0

  return (
    <div className={cn('relative', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" role="group" aria-label={defaultAriaLabel}>
        <defs>
          <pattern id={dotId} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="var(--ink)" fillOpacity="0.1" />
          </pattern>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--purple-d)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--purple-d)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <rect x={PAD_L} y={PAD_T} width={W - PAD_L - PAD_R} height={H - PAD_T - PAD_B} rx={10} fill={`url(#${dotId})`} />

        {ticks.map((t) => (
          <g key={t} aria-hidden="true">
            <line x1={PAD_L} x2={W - PAD_R} y1={toY(t)} y2={toY(t)} stroke="var(--chart-grid)" strokeWidth="1" />
            <text x={PAD_L - 8} y={toY(t) + 3.5} textAnchor="end" fill="var(--chart-muted)" className="text-micro tabular-nums">
              {formatCompact(t)}
            </text>
          </g>
        ))}

        {meta !== null && meta > 0 ? (
          <line
            x1={PAD_L}
            x2={W - PAD_R}
            y1={toY(meta)}
            y2={toY(meta)}
            stroke="var(--purple)"
            strokeOpacity="0.5"
            strokeDasharray="4 4"
            strokeWidth="1.25"
          />
        ) : null}

        {prevLine ? (
          <path d={prevLine} fill="none" stroke="var(--chart-muted)" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
        ) : null}

        {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}

        {fcLine ? (
          <path d={fcLine} fill="none" stroke="var(--purple)" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" />
        ) : null}

        {curLine ? (
          <path d={curLine} fill="none" stroke="var(--purple-d)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}

        {todayPoint ? (
          <g>
            <circle cx={todayPoint.x} cy={todayPoint.y} r="7" fill="var(--purple-100)" fillOpacity="0.7" />
            <circle cx={todayPoint.x} cy={todayPoint.y} r="4.2" fill="var(--tile)" stroke="var(--purple-d)" strokeWidth="2.5" />
            {badgeText ? (
              <g aria-hidden="true">
                <rect x={badgeX} y={badgeY} width={badgeW} height="22" rx="11" fill="var(--purple-50)" stroke="var(--purple-100)" strokeWidth="1" />
                <text x={badgeX + badgeW / 2} y={badgeY + 14.5} textAnchor="middle" fill="var(--purple-ink)" className="text-micro font-semibold tabular-nums">
                  {badgeText}
                </text>
              </g>
            ) : null}
          </g>
        ) : null}

        {curCoords.map((pt, i) => (
          <g
            key={`${pt.day}-${i}`}
            role="button"
            tabIndex={0}
            aria-label={`${pt.dateLabel ?? `Dia ${pt.day}`}: ${formatBRL(pt.value)}`}
            onMouseEnter={() => setActiveIdx(i)}
            onMouseLeave={() => setActiveIdx((cur) => (cur === i ? null : cur))}
            onFocus={() => setActiveIdx(i)}
            onBlur={() => setActiveIdx((cur) => (cur === i ? null : cur))}
            className="cursor-pointer outline-none"
          >
            <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
            {activeIdx === i ? <circle cx={pt.x} cy={pt.y} r="4" fill="var(--purple-d)" /> : null}
          </g>
        ))}

        {[1, Math.ceil(totalDays / 2), totalDays].map((d) => (
          <text key={d} x={toX(d)} y={H - 6} textAnchor="middle" fill="var(--chart-muted)" className="text-micro tabular-nums" aria-hidden="true">
            {d}
          </text>
        ))}
      </svg>

      {activePoint ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-2 right-3 rounded-card bg-tile/95 px-3 py-2 text-meta shadow-lift ring-1 ring-ink/10 backdrop-blur-md"
        >
          <b className="block font-semibold text-ink">{activePoint.dateLabel ?? `Dia ${activePoint.day}`}</b>
          <span className="block text-purple-ink tabular-nums">Atual: {formatBRL(activePoint.value)}</span>
          {prevAtDay !== undefined ? (
            <span className="block text-ink-2 tabular-nums">Anterior: {formatBRL(prevAtDay)}</span>
          ) : null}
        </div>
      ) : null}

      <table className="sr-only">
        <caption>Série diária de faturamento</caption>
        <tbody>
          {current.map((pt) => (
            <tr key={`c-${pt.day}`}>
              <td>{pt.dateLabel ?? `Dia ${pt.day}`}</td>
              <td>{formatBRL(pt.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
