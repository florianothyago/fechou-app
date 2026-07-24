import { describe, it, expect } from 'vitest'
import { formatDataAgendamento, parseLocalDateOnly, parseLocalDateTime, minutosDoDia, formatHoraAgendamento } from '@/lib/agenda-time'

describe('agenda timezone', () => {
  it('preserva o horário local escolhido ao montar o Date do agendamento', () => {
    const dt = parseLocalDateTime('2026-07-10T09:30:00')

    expect(dt.getUTCFullYear()).toBe(2026)
    expect(dt.getUTCMonth()).toBe(6)
    expect(dt.getUTCDate()).toBe(10)
    expect(dt.getUTCHours()).toBe(9)
    expect(dt.getUTCMinutes()).toBe(30)
    expect(minutosDoDia(dt)).toBe(570)
    expect(formatHoraAgendamento(dt)).toBe('09:30')
  })

  it('mantém a data em UTC para consultas de dia', () => {
    const inicio = parseLocalDateOnly('2026-07-10')
    const fim = new Date(inicio.getTime() + 24 * 60 * 60 * 1000)

    expect(inicio.getUTCDate()).toBe(10)
    expect(fim.getUTCDate()).toBe(11)
    expect(formatDataAgendamento(inicio)).toBe('2026-07-10')
  })
})
