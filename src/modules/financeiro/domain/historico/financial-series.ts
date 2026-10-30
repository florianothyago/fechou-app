import { ValidationError } from '@/shared/errors/domain-errors'
import { getDayBoundsUTC } from '@/shared/civil-time/agenda-time'
import { instantToCivilDate, toIanaTimeZone, toInstant } from '@/shared/civil-time'

type FinancialHistoryFilter = { data?: string; periodo?: string }

export type FinancialSeriesPeriod = {
  fromInclusive: string
  toExclusive: string
  basis: 'appointment-civil' | 'settlement-instant'
  timeZone: string | null
}

export type FinancialSeriesPoint = { date: string; total: number }

const toDateKey = (date: Date) => date.toISOString().slice(0, 10)

/** Bounds address wall-clock storage; the zone only determines today's civil date. */
export function getFinancialHistoryWindow(query: FinancialHistoryFilter, now: Date, timeZone?: string): {
  start: Date
  end: Date
  period: FinancialSeriesPeriod
} {
  let start: Date
  let end: Date

  if (query.data) {
    const bounds = getDayBoundsUTC(query.data)
    start = bounds.start
    end = bounds.end
  } else {
    const today = timeZone ? instantToCivilDate(toInstant(now), toIanaTimeZone(timeZone)) : toDateKey(now)
    const todayBounds = getDayBoundsUTC(today)
    end = todayBounds.end
    start = new Date(end)

    const selectedPeriod = query.periodo ?? 'semana'
    if (selectedPeriod === 'semana') {
      start.setUTCDate(start.getUTCDate() - 7)
    } else if (selectedPeriod === 'mes') {
      // Preserve the existing rolling-month filter semantics.
      start.setUTCMonth(start.getUTCMonth() - 1)
      start.setUTCDate(start.getUTCDate() + 1)
    } else if (selectedPeriod === 'ano') {
      // Preserve the existing rolling-year filter semantics.
      start.setUTCFullYear(start.getUTCFullYear() - 1)
      start.setUTCDate(start.getUTCDate() + 1)
    } else {
      throw new ValidationError('Período inválido. Use semana, mes ou ano.')
    }
  }

  return {
    start,
    end,
    period: {
      fromInclusive: toDateKey(start),
      toExclusive: toDateKey(end),
      basis: 'appointment-civil',
      timeZone: timeZone ?? null,
    },
  }
}

/** Return one point per civil date, including dates with no loaded records. */
export function buildFinancialSeries(
  start: Date,
  end: Date,
  records: ReadonlyArray<{ date: string; total: number }>,
): FinancialSeriesPoint[] {
  const totals = new Map<string, number>()
  for (const record of records) {
    totals.set(record.date, (totals.get(record.date) ?? 0) + record.total)
  }

  const series: FinancialSeriesPoint[] = []
  for (let cursor = new Date(start); cursor < end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = toDateKey(cursor)
    const total = totals.get(date) ?? 0
    series.push({ date, total: Math.round(total * 100) / 100 })
  }
  return series
}
