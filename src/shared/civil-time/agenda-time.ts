import { ValidationError } from '../errors/domain-errors'

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }
  const probe = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  )
}

export function parseCivilDate(value: string): Date {
  const trimmed = value.trim()
  const parts = trimmed.split('-')
  if (parts.length !== 3) {
    throw new ValidationError('Formato de data inválido. Use YYYY-MM-DD.')
  }
  const [year, month, day] = parts.map(Number)
  if (!isValidCalendarDate(year, month, day)) {
    throw new ValidationError(`Data civil inválida: ${value}`)
  }
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
}

export function parseLocalDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
}

export function parseLocalDateTime(value: string): Date {
  const normalized = value.includes('T') ? value : `${value.substring(0, 10)}T${value.substring(11)}`
  const [datePart, timePart] = normalized.split('T')
  if (!datePart || !timePart) {
    throw new ValidationError('Formato de data/hora inválido')
  }

  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)

  if (
    !isValidCalendarDate(year, month, day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    throw new ValidationError('Formato de data/hora inválido')
  }

  // A agenda guarda o horário de parede do salão em componentes UTC. Assim,
  // "09:30" continua sendo "09:30" independentemente do fuso do processo.
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0))
}

export function getDayBoundsUTC(dateStr: string): { start: Date; end: Date } {
  const start = parseCivilDate(dateStr)
  const end = new Date(
    Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      start.getUTCDate() + 1,
      0,
      0,
      0,
      0,
    ),
  )
  return { start, end }
}

export function getMonthBoundsUTC(year: number, month1To12: number): { start: Date; end: Date } {
  if (!Number.isInteger(year) || !Number.isInteger(month1To12) || month1To12 < 1 || month1To12 > 12) {
    throw new ValidationError('Mês/ano inválido para recorte mensal')
  }
  const start = new Date(Date.UTC(year, month1To12 - 1, 1, 0, 0, 0, 0))
  const end =
    month1To12 === 12
      ? new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0))
      : new Date(Date.UTC(year, month1To12, 1, 0, 0, 0, 0))
  return { start, end }
}

export function parseCivilDateRangeUTC(dateStr: string): { start: Date; end: Date } {
  return getDayBoundsUTC(dateStr)
}

export function parseCivilMonthRangeUTC(month1To12: number, year: number): { start: Date; end: Date } {
  return getMonthBoundsUTC(year, month1To12)
}

export function daysBetweenCivilDatesUTC(a: Date, b: Date): number {
  const utcMidnightA = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())
  const utcMidnightB = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate())
  return Math.round((utcMidnightB - utcMidnightA) / 86_400_000)
}

export function minutosDoDia(data: Date): number {
  return data.getUTCHours() * 60 + data.getUTCMinutes()
}

export function formatHoraAgendamento(data: Date): string {
  return `${String(data.getUTCHours()).padStart(2, '0')}:${String(data.getUTCMinutes()).padStart(2, '0')}`
}

export function formatDataAgendamento(data: Date): string {
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, '0')}-${String(data.getUTCDate()).padStart(2, '0')}`
}

