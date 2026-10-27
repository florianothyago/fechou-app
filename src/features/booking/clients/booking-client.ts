import { z } from 'zod'
import { requestJson } from '@/features/shared/http/request-json'

const timeSlot = z.string().regex(/^\d{2}:\d{2}$/)
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const money = z.number().finite().nonnegative()
const positiveMinutes = z.number().int().positive()
const nonNegativeMinutes = z.number().int().nonnegative()

const publicProfessionalSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
})

const publicUpsellSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  preco: money,
  duracaoMinutos: nonNegativeMinutes,
})

const publicServiceSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  precoBase: z.number().finite().positive(),
  duracaoMinutos: positiveMinutes,
  upsells: z.array(publicUpsellSchema).default([]),
})

const publicSalonCatalogSchema = z.object({
  nome: z.string().min(1),
  slug: z.string().min(1),
  horaAbertura: z.number().int().min(0).max(1440),
  horaFechamento: z.number().int().min(0).max(1440),
  profissionais: z.array(publicProfessionalSchema),
  servicos: z.array(publicServiceSchema),
})

const publicAvailabilitySchema = z.object({
  slots: z.array(timeSlot),
})

const publicBookingCreatedSchema = z.object({
  id: z.string().min(1),
  horario: timeSlot,
  cliente: z.string().min(1),
  profissional: z.string().min(1),
  servico: z.string().min(1),
  upsells: z.array(z.string()).default([]),
  status: z.string().min(1),
  precoCentavos: z.number().int().nonnegative().optional(),
  preco: money,
  duracaoTotal: positiveMinutes,
  accessToken: z.string().min(1).optional(),
  ok: z.boolean().optional(),
  mensagem: z.string().optional(),
})

export type PublicProfessionalDTO = z.infer<typeof publicProfessionalSchema>
export type PublicUpsellDTO = z.infer<typeof publicUpsellSchema>
export type PublicServiceDTO = z.infer<typeof publicServiceSchema>
export type PublicSalonCatalog = z.infer<typeof publicSalonCatalogSchema>
export type PublicAvailabilityResponse = z.infer<typeof publicAvailabilitySchema>
export type PublicBookingReceipt = z.infer<typeof publicBookingCreatedSchema>

export interface CreatePublicBookingInput {
  slug: string
  profissionalId: string
  servicoId: string
  dataHora: string
  clienteNome: string
  clienteTelefone?: string
  upsellIds?: string[]
}

export interface BookingConfirmation {
  readonly id: string
  readonly horario: string
  readonly cliente: string
  readonly profissional: string
  readonly servico: string
  readonly upsells: readonly string[]
  readonly status: string
  readonly preco: number
  readonly duracaoTotal: number
  readonly managementPath: string | null
}

/**
 * Constrói a confirmação de reserva derivada do recibo do servidor.
 * Nunca usa operationId como grant e não promete envio de mensagem externa.
 */
export function buildBookingConfirmation(
  slug: string,
  receipt: PublicBookingReceipt,
): BookingConfirmation {
  const token = receipt.accessToken?.trim()
  const managementPath = token
    ? `/${encodeURIComponent(slug)}/reagendar/${encodeURIComponent(receipt.id)}?token=${encodeURIComponent(token)}`
    : null

  return {
    id: receipt.id,
    horario: receipt.horario,
    cliente: receipt.cliente,
    profissional: receipt.profissional,
    servico: receipt.servico,
    upsells: receipt.upsells,
    status: receipt.status,
    preco: receipt.preco,
    duracaoTotal: receipt.duracaoTotal,
    managementPath,
  }
}

export function loadPublicSalonCatalog(
  slug: string,
  signal?: AbortSignal,
): Promise<PublicSalonCatalog> {
  if (!slug.trim()) {
    return Promise.reject(new RangeError('Slug do salão é obrigatório'))
  }
  return requestJson(
    `/api/agendar/${encodeURIComponent(slug.trim())}`,
    value => publicSalonCatalogSchema.parse(value),
    { signal },
  )
}

export function loadPublicBookingAvailability(
  params: {
    slug: string
    profissionalId: string
    data: string
    duracaoServico: number
  },
  signal?: AbortSignal,
): Promise<PublicAvailabilityResponse> {
  if (!dateStr.safeParse(params.data).success) {
    return Promise.reject(new RangeError('Data civil inválida'))
  }
  const query = new URLSearchParams({
    slug: params.slug,
    profissionalId: params.profissionalId,
    data: params.data,
    duracaoServico: String(params.duracaoServico),
  })
  return requestJson(
    `/api/agenda/disponibilidade?${query.toString()}`,
    value => publicAvailabilitySchema.parse(value),
    { signal },
  )
}

export function createPublicBooking(
  input: CreatePublicBookingInput,
  operationId: string,
  signal?: AbortSignal,
): Promise<PublicBookingReceipt> {
  return requestJson(
    `/api/agendar/${encodeURIComponent(input.slug.trim())}`,
    value => publicBookingCreatedSchema.parse(value),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': operationId,
      },
      body: JSON.stringify({
        profissionalId: input.profissionalId,
        servicoId: input.servicoId,
        dataHora: input.dataHora,
        clienteNome: input.clienteNome.trim(),
        clienteTelefone: input.clienteTelefone?.trim() ?? '',
        upsellIds: input.upsellIds && input.upsellIds.length > 0 ? input.upsellIds : undefined,
      }),
      signal,
    },
  )
}
