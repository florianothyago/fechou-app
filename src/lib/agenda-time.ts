export function parseLocalDateTime(value: string): Date {
  const normalized = value.includes('T') ? value : `${value.substring(0, 10)}T${value.substring(11)}`
  const [datePart, timePart] = normalized.split('T')
  if (!datePart || !timePart) {
    throw new Error('Formato de data/hora inválido')
  }

  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)

  // A agenda guarda o horário de parede do salão em componentes UTC. Assim,
  // "09:30" continua sendo "09:30" independentemente do fuso do processo.
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0))
}

export function parseLocalDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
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
