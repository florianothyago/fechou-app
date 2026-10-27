import { describe, expect, it } from 'vitest'
import {
  civilDateTimeToInstant,
  civilDayBounds,
  civilMonthBounds,
  instantToCivilDate,
  instantToCivilDateTime,
  toCivilDate,
  toCivilDateTime,
  toIanaTimeZone,
  toInstant,
} from '../src/shared/civil-time/iana-time'

const zone = toIanaTimeZone
const instant = (iso: string) => toInstant(new Date(iso))

describe('explicit IANA civil time', () => {
  it.each([
    ['2026-10-20T12:00:00.000Z', 'America/Sao_Paulo', '2026-10-20T09:00:00.000'],
    ['2026-10-20T12:00:00.000Z', 'America/Manaus', '2026-10-20T08:00:00.000'],
    ['2026-01-01T02:30:00.000Z', 'America/Sao_Paulo', '2025-12-31T23:30:00.000'],
  ])('maps %s in %s to %s', (iso, tz, civil) => {
    expect(instantToCivilDateTime(instant(iso), zone(tz))).toBe(civil)
    expect(instantToCivilDate(instant(iso), zone(tz))).toBe(civil.slice(0, 10))
  })

  it('converts normal civil values both ways and rejects invalid inputs', () => {
    const tz = zone('America/Sao_Paulo')
    const value = toCivilDateTime('2026-10-20T09:30')
    const result = civilDateTimeToInstant(value, tz)
    expect(result.toISOString()).toBe('2026-10-20T12:30:00.000Z')
    expect(() => zone('Invalid/Timezone')).toThrow(RangeError)
    expect(() => zone('+03:00')).toThrow(RangeError)
    expect(() => zone('-03')).toThrow(RangeError)
    expect(zone('Etc/GMT+3')).toBe('Etc/GMT+3')
    expect(() => toCivilDate('2025-02-29')).toThrow(RangeError)
    expect(() => toCivilDateTime('2026-10-20T12:00.123')).toThrow(RangeError)
    expect(() => toInstant(new Date(Number.NaN))).toThrow(RangeError)
  })

  it('handles years 0 through 99 without Date.UTC year remapping', () => {
    const utc = zone('UTC')
    const value = toCivilDateTime('0099-01-02T03:04:05.123')
    const result = civilDateTimeToInstant(value, utc)
    expect(result.toISOString()).toBe('0099-01-02T03:04:05.123Z')
    expect(instantToCivilDateTime(result, utc)).toBe(value)
    const yearZero = civilDateTimeToInstant(toCivilDateTime('0000-01-02T03:04:05'), utc)
    expect(yearZero.toISOString()).toBe('0000-01-02T03:04:05.000Z')
    expect(instantToCivilDateTime(yearZero, utc)).toBe('0000-01-02T03:04:05.000')
  })

  it('rejects DST gaps and folds instead of guessing', () => {
    const ny = zone('America/New_York')
    expect(() => civilDateTimeToInstant(toCivilDateTime('2024-03-10T02:30'), ny)).toThrow(/inexistente/)
    expect(() => civilDateTimeToInstant(toCivilDateTime('2024-11-03T01:30'), ny)).toThrow(/ambíguo/)
  })

  it('preserves historical second-level offsets', () => {
    const paris = zone('Europe/Paris')
    const result = civilDateTimeToInstant(toCivilDateTime('1900-01-01T12:00:00.123'), paris)
    expect(result.toISOString()).toBe('1900-01-01T11:50:39.123Z')
    expect(instantToCivilDateTime(result, paris)).toBe('1900-01-01T12:00:00.123')
  })

  it('returns local half-open day and month bounds across offset and year boundaries', () => {
    const sp = zone('America/Sao_Paulo')
    expect(civilDayBounds(toCivilDate('2025-12-31'), sp)).toEqual({
      start: instant('2025-12-31T03:00:00.000Z'), end: instant('2026-01-01T03:00:00.000Z'),
    })
    expect(civilMonthBounds(2026, 1, sp)).toEqual({
      start: instant('2026-01-01T03:00:00.000Z'), end: instant('2026-02-01T03:00:00.000Z'),
    })
    const ny = zone('America/New_York')
    expect(civilDayBounds(toCivilDate('2024-03-10'), ny).end.getTime() - civilDayBounds(toCivilDate('2024-03-10'), ny).start.getTime()).toBe(23 * 60 * 60 * 1000)
    expect(civilDayBounds(toCivilDate('2024-11-03'), ny).end.getTime() - civilDayBounds(toCivilDate('2024-11-03'), ny).start.getTime()).toBe(25 * 60 * 60 * 1000)
  })
})
