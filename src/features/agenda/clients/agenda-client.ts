import { z } from 'zod'
import { requestJson } from '@/features/shared/http/request-json'

const timeSlot = z.string().regex(/^\d{2}:\d{2}$/)
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const money = z.number().finite().nonnegative()

const adicionalDetalheSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  preco: money,
  duracaoMinutos: z.number().int().nonnegative().optional(),
})

const agendaItemSchema = z.object({
  id: z.string().min(1),
  horario: timeSlot,
  cliente: z.string(),
  profissional: z.string(),
  profissionalId: z.string().optional(),
  servico: z.string(),
  servicoId: z.string().min(1),
  adicionais: z.array(z.string()),
  adicionaisDetalhe: z.array(adicionalDetalheSchema),
  status: z.string().min(1),
  preco: money,
  observacoes: z.string().nullable().optional(),
  duracaoMinutos: z.number().int().positive().optional(),
})

const monthSchema = z.object({
  dias: z.array(z.number().int().min(1).max(31)),
})

const daySchema = z.object({
  agendamentos: z.array(agendaItemSchema),
})

const availabilitySchema = z.object({
  slots: z.array(timeSlot),
})

const configSchema = z.object({
  horaAbertura: z.number().int().min(0).max(1440).optional(),
  horaFechamento: z.number().int().min(0).max(1440).optional(),
})

export type AgendaDayItem = z.infer<typeof agendaItemSchema>
export type AgendaMonthResponse = z.infer<typeof monthSchema>
export type AgendaDayResponse = z.infer<typeof daySchema>
export type AgendaAvailabilityResponse = z.infer<typeof availabilitySchema>
export type AgendaHoursConfig = { horaAbertura: number; horaFechamento: number }

export function formatCivilMonthBounds(year: number, monthIndexZeroBased: number): { inicio: string; fim: string } {
  if (!Number.isInteger(year) || year < 1900 || year > 9999 || !Number.isInteger(monthIndexZeroBased) || monthIndexZeroBased < 0 || monthIndexZeroBased > 11) {
    throw new RangeError('Mês ou ano civil inválido')
  }
  const monthNumber = monthIndexZeroBased + 1
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const ym = `${String(year).padStart(4, '0')}-${String(monthNumber).padStart(2, '0')}`
  return {
    inicio: `${ym}-01`,
    fim: `${ym}-${String(lastDay).padStart(2, '0')}`,
  }
}

export function formatCivilDateString(year: number, monthIndexZeroBased: number, day: number): string {
  const value = `${String(year).padStart(4, '0')}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  if (!dateStr.safeParse(value).success) throw new RangeError('Data civil inválida')
  return value
}

export function loadAgendaMonth(year: number, monthIndexZeroBased: number, signal?: AbortSignal): Promise<AgendaMonthResponse> {
  const { inicio, fim } = formatCivilMonthBounds(year, monthIndexZeroBased)
  const query = new URLSearchParams({ inicio, fim })
  return requestJson(`/api/agenda/mes?${query.toString()}`, value => monthSchema.parse(value), { signal })
}

export function loadAgendaDay(civilDate: string, signal?: AbortSignal): Promise<AgendaDayResponse> {
  if (!dateStr.safeParse(civilDate).success) {
    return Promise.reject(new RangeError('Data civil inválida'))
  }
  const query = new URLSearchParams({ data: civilDate })
  return requestJson(`/api/agenda/dia?${query.toString()}`, value => daySchema.parse(value), { signal })
}

export function loadAgendaAvailability(
  params: { slug: string; profissionalId: string; data: string; duracaoServico: number },
  signal?: AbortSignal,
): Promise<AgendaAvailabilityResponse> {
  const query = new URLSearchParams({
    slug: params.slug,
    profissionalId: params.profissionalId,
    data: params.data,
    duracaoServico: String(params.duracaoServico),
  })
  return requestJson(`/api/agenda/disponibilidade?${query.toString()}`, value => availabilitySchema.parse(value), { signal })
}

export async function loadAgendaHoursConfig(signal?: AbortSignal): Promise<AgendaHoursConfig> {
  const parsed = await requestJson('/api/configuracoes', value => configSchema.parse(value), { signal })
  return {
    horaAbertura: parsed.horaAbertura ?? 480,
    horaFechamento: parsed.horaFechamento ?? 1200,
  }
}
