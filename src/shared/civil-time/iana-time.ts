import { TZDate } from '@date-fns/tz'

/** Explicit, timezone-aware civil time primitives. Ranges are half-open [start, end). */
export type IanaTimeZone = string & { readonly __ianaTimeZone: unique symbol }
export type Instant = Date & { readonly __instant: unique symbol }
export type CivilDate = string & { readonly __civilDate: unique symbol }
export type CivilDateTime = string & { readonly __civilDateTime: unique symbol }
export type InstantBounds = { start: Instant; end: Instant }

const MS_PER_DAY = 86_400_000
const SEARCH_RADIUS_MS = 48 * 60 * 60 * 1000
const PROBE_STEP_MS = 15 * 60 * 1000

function utcMillis(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, second, ms)
  return date.getTime()
}

function assertDateParts(year: number, month: number, day: number): void {
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new RangeError('Data civil inválida')
  }
  const probe = new Date(utcMillis(year, month, day))
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() + 1 !== month || probe.getUTCDate() !== day) {
    throw new RangeError('Data civil inválida')
  }
}

const validZones = new Set<string>()
const formatters = new Map<string, Intl.DateTimeFormat>()

export function toIanaTimeZone(value: string): IanaTimeZone {
  if (!value || value.trim() !== value || /^[+-]\d/.test(value) || /^(?:UTC|GMT)[+-]/i.test(value)) {
    throw new RangeError('Fuso IANA inválido')
  }
  if (!validZones.has(value)) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value }).format(0)
      validZones.add(value)
    } catch {
      throw new RangeError(`Fuso IANA inválido: ${value}`)
    }
  }
  return value as IanaTimeZone
}

export function toInstant(value: Date): Instant {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) throw new RangeError('Instante inválido')
  return new Date(value.getTime()) as Instant
}

export function toCivilDate(value: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) throw new RangeError('Data civil deve usar YYYY-MM-DD')
  const [, y, m, d] = match
  assertDateParts(Number(y), Number(m), Number(d))
  return value as CivilDate
}

export function toCivilDateTime(value: string): CivilDateTime {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value)
  if (!match) throw new RangeError('Data/hora civil inválida')
  const [, ys, mos, ds, hs, mis, ss = '0', frac = '0'] = match
  assertDateParts(Number(ys), Number(mos), Number(ds))
  if (+hs > 23 || +mis > 59 || +ss > 59) throw new RangeError('Data/hora civil inválida')
  return `${ys}-${mos}-${ds}T${hs}:${mis}:${ss.padStart(2, '0')}.${frac.padEnd(3, '0')}` as CivilDateTime
}

function formatter(timeZone: IanaTimeZone): Intl.DateTimeFormat {
  let fmt = formatters.get(timeZone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone, year: 'numeric', era: 'short', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    })
    formatters.set(timeZone, fmt)
  }
  return fmt
}

function partsAt(epochMs: number, fmt: Intl.DateTimeFormat) {
  const parts = Object.fromEntries(fmt.formatToParts(new Date(epochMs)).map(({ type, value }) => [type, value]))
  const displayedYear = +parts.year
  return { year: parts.era === 'BC' ? 1 - displayedYear : displayedYear, month: +parts.month, day: +parts.day, hour: +parts.hour, minute: +parts.minute, second: +parts.second }
}

function localMillis(parts: ReturnType<typeof partsAt>): number {
  return utcMillis(parts.year, parts.month, parts.day, parts.hour, parts.minute, parts.second)
}

function offsetAt(probe: number, fmt: Intl.DateTimeFormat): number {
  return localMillis(partsAt(probe, fmt)) + ((probe % 1000 + 1000) % 1000) - probe
}

export function instantToCivilDateTime(instant: Instant, timeZone: IanaTimeZone): CivilDateTime {
  const ms = instant.getTime()
  const local = new TZDate(ms, timeZone)
  const p = { year: local.getFullYear(), month: local.getMonth() + 1, day: local.getDate(), hour: local.getHours(), minute: local.getMinutes(), second: local.getSeconds() }
  const milli = ((ms % 1000) + 1000) % 1000
  return toCivilDateTime(`${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}T${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}:${String(p.second).padStart(2, '0')}.${String(milli).padStart(3, '0')}`)
}

export function instantToCivilDate(instant: Instant, timeZone: IanaTimeZone): CivilDate {
  return toCivilDate(instantToCivilDateTime(instant, timeZone).slice(0, 10))
}

export function civilDateTimeToInstant(value: CivilDateTime, timeZone: IanaTimeZone): Instant {
  const [datePart, timePart] = value.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute, secondMs] = timePart.split(':')
  const [second, milli = '0'] = secondMs.split('.')
  const desired = { year, month, day, hour: +hour, minute: +minute, second: +second }
  const desiredMs = utcMillis(year, month, day, +hour, +minute, +second, +milli)
  const fmt = formatter(timeZone)
  const offsets = new Set<number>()
  const baseOffset = offsetAt(desiredMs, fmt)
  if (
    offsetAt(desiredMs - SEARCH_RADIUS_MS, fmt) === baseOffset &&
    offsetAt(desiredMs - MS_PER_DAY, fmt) === baseOffset &&
    offsetAt(desiredMs + MS_PER_DAY, fmt) === baseOffset &&
    offsetAt(desiredMs + SEARCH_RADIUS_MS, fmt) === baseOffset
  ) {
    offsets.add(baseOffset)
  } else {
    for (let probe = desiredMs - SEARCH_RADIUS_MS; probe <= desiredMs + SEARCH_RADIUS_MS; probe += PROBE_STEP_MS) {
      offsets.add(offsetAt(probe, fmt))
    }
  }
  const candidates = new Set<number>()
  for (const offset of offsets) {
    const candidate = desiredMs - offset
    const p = partsAt(candidate, fmt)
    if (p.year === desired.year && p.month === desired.month && p.day === desired.day && p.hour === desired.hour && p.minute === desired.minute && p.second === desired.second) candidates.add(candidate)
  }
  if (candidates.size !== 1) throw new RangeError(candidates.size ? 'Horário civil ambíguo no fuso informado' : 'Horário civil inexistente no fuso informado')
  return toInstant(new Date([...candidates][0]))
}

export function civilDayBounds(date: CivilDate, timeZone: IanaTimeZone): InstantBounds {
  const [year, month, day] = date.split('-').map(Number)
  const next = new Date(utcMillis(year, month, day + 1))
  const nextDate = toCivilDate(`${String(next.getUTCFullYear()).padStart(4, '0')}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`)
  return { start: civilDateTimeToInstant(toCivilDateTime(`${date}T00:00`), timeZone), end: civilDateTimeToInstant(toCivilDateTime(`${nextDate}T00:00`), timeZone) }
}

export function civilMonthBounds(year: number, month: number, timeZone: IanaTimeZone): InstantBounds {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) throw new RangeError('Mês civil inválido')
  const start = toCivilDate(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`)
  const nextYear = month === 12 ? year + 1 : year
  const nextMonth = month === 12 ? 1 : month + 1
  const end = toCivilDate(`${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-01`)
  return { start: civilDateTimeToInstant(toCivilDateTime(`${start}T00:00`), timeZone), end: civilDateTimeToInstant(toCivilDateTime(`${end}T00:00`), timeZone) }
}
