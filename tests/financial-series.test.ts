import { describe, expect, it } from 'vitest'
import { ValidationError } from '@/shared/errors/domain-errors'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { buildFinancialSeries, getFinancialHistoryWindow } from '@/modules/financeiro/domain/historico/financial-series'

const iso = (date: Date) => date.toISOString().slice(0, 10)

describe('financial history series contract', () => {
  it.each([
    ['month boundary', '2026-03-01T16:30:00.000Z', '2026-02-23', '2026-03-02'],
    ['year boundary', '2026-01-03T04:00:00.000Z', '2025-12-28', '2026-01-04'],
    ['leap day', '2024-03-01T12:00:00.000Z', '2024-02-24', '2024-03-02'],
  ])('returns seven dates across %s', (_label, instant, from, to) => {
    const window = getFinancialHistoryWindow({}, new Date(instant))
    expect(window.period).toMatchObject({
      fromInclusive: from,
      toExclusive: to,
      basis: 'appointment-civil',
      timeZone: null,
    })
    const dates = buildFinancialSeries(window.start, window.end, []).map((point) => point.date)
    expect(dates).toHaveLength(7)
    expect(new Set(dates).size).toBe(7)
    expect(dates[0]).toBe(from)
    expect(dates.at(-1)).toBe(iso(new Date(Date.parse(`${to}T00:00:00.000Z`) - 86_400_000)))
  })

  it('keeps zero dates and reconciles loaded totals by ISO civil date', () => {
    const window = getFinancialHistoryWindow({}, new Date('2026-10-27T18:00:00.000Z'))
    const series = buildFinancialSeries(window.start, window.end, [
      { date: '2026-10-21', total: 18.5 },
      { date: '2026-10-21', total: 1.5 },
      { date: '2026-10-27', total: 7 },
    ])
    expect(series).toHaveLength(7)
    expect(series.find((point) => point.date === '2026-10-21')?.total).toBe(20)
    expect(series.find((point) => point.date === '2026-10-22')?.total).toBe(0)
    expect(series.reduce((sum, point) => sum + point.total, 0)).toBe(27)
  })

  it('keeps explicit day filters and existing rolling month/year windows', () => {
    expect(getFinancialHistoryWindow({ data: '2024-02-29', periodo: 'ano' }, new Date('2026-10-27T00:00:00Z')).period)
      .toMatchObject({ fromInclusive: '2024-02-29', toExclusive: '2024-03-01' })
    expect(getFinancialHistoryWindow({ periodo: 'mes' }, new Date('2026-03-31T12:00:00Z')).period)
      .toMatchObject({ fromInclusive: '2026-03-02', toExclusive: '2026-04-01' })
    expect(getFinancialHistoryWindow({ periodo: 'ano' }, new Date('2024-02-29T12:00:00Z')).period)
      .toMatchObject({ fromInclusive: '2023-03-02', toExclusive: '2024-03-01' })
  })

  it('maps unsupported periods to HTTP 400 through the existing domain error contract', async () => {
    let failure: unknown
    try {
      getFinancialHistoryWindow({ periodo: 'trimestre' }, new Date('2026-10-27T00:00:00Z'))
    } catch (error) {
      failure = error
    }
    expect(failure).toBeInstanceOf(ValidationError)
    expect(errorToHttpResponse(failure).status).toBe(400)
  })
})
