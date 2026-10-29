import { describe, expect, it } from 'vitest'
import { civilDayBounds, instantToCivilDate, instantToCivilDateTime, toCivilDate, toIanaTimeZone, toInstant } from './iana-time'

describe('fuso por salão', () => {
  it('calcula datas locais distintas para o mesmo instante e os limites correspondentes', () => {
    const now = toInstant(new Date('2026-01-01T03:30:00Z'))
    const saoPaulo = toIanaTimeZone('America/Sao_Paulo')
    const manaus = toIanaTimeZone('America/Manaus')
    expect(instantToCivilDate(now, saoPaulo)).toBe('2026-01-01')
    expect(instantToCivilDate(now, manaus)).toBe('2025-12-31')
    expect(civilDayBounds(toCivilDate('2026-01-01'), saoPaulo).start.toISOString()).toBe('2026-01-01T03:00:00.000Z')
    expect(civilDayBounds(toCivilDate('2025-12-31'), manaus).end.toISOString()).toBe('2026-01-01T04:00:00.000Z')
  })
  it('respeita mudanças históricas de horário de verão e rejeita horas inexistentes ou ambíguas', async () => {
    const zone = toIanaTimeZone('America/Sao_Paulo')
    expect(instantToCivilDateTime(toInstant(new Date('2018-11-04T03:30:00Z')), zone)).toBe('2018-11-04T01:30:00.000')
    const { civilDateTimeToInstant, toCivilDateTime } = await import('./iana-time')
    expect(() => civilDateTimeToInstant(toCivilDateTime('2018-11-04T00:30'), zone)).toThrow(/inexistente/)
    expect(() => civilDateTimeToInstant(toCivilDateTime('2019-02-16T23:30'), zone)).toThrow(/ambíguo/)
  })
})
