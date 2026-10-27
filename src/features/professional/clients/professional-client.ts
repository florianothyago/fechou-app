import { z } from 'zod'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import type { ReadState } from '@/features/shared/feedback/read-state'

const timeSlot = z.string().regex(/^\d{2}:\d{2}$/)
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const money = z.number().finite().nonnegative()
const nonNegativeCount = z.number().int().nonnegative()

const portalServiceSummarySchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  precoBase: z.number().finite().positive(),
  duracaoMinutos: z.number().int().positive(),
})

const portalMeSchema = z.object({
  profissional: z.object({
    id: z.string().min(1),
    nome: z.string().min(1),
    tipoVinculo: z.string().min(1),
    geraFinanceiro: z.boolean(),
    aluguelMensal: money,
    ativo: z.boolean(),
  }),
  salao: z.object({
    nome: z.string().min(1),
    slug: z.string().min(1),
    horaAbertura: z.number().int().min(0).max(1440),
    horaFechamento: z.number().int().min(0).max(1440),
  }),
  resumo: z.object({
    agendamentosHoje: nonNegativeCount,
    totalAtendidos: nonNegativeCount,
    saldoAPagar: z.number().finite(),
    servicosVinculados: z.array(portalServiceSummarySchema),
  }),
})

const portalAgendaExtraSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  preco: money,
})

const portalAgendaItemSchema = z.object({
  id: z.string().min(1),
  horario: timeSlot,
  data: dateStr,
  cliente: z.string(),
  clienteTelefone: z.string().default(''),
  servico: z.string(),
  servicoId: z.string().min(1),
  preco: money,
  status: z.string().min(1),
  observacoes: z.string().nullable().optional(),
  duracaoMinutos: z.number().int().positive().optional(),
  adicionais: z.array(portalAgendaExtraSchema).default([]),
})

const portalAgendaResponseSchema = z.object({
  agendamentos: z.array(portalAgendaItemSchema),
})

const portalLinkedServiceSchema = portalServiceSummarySchema.extend({
  totalExecucoes: nonNegativeCount,
})

const portalServicesResponseSchema = z.object({
  servicos: z.array(portalLinkedServiceSchema),
  totalServicosSalao: nonNegativeCount,
})

export type ProfessionalPortalMe = z.infer<typeof portalMeSchema>
export type ProfessionalAgendaItem = z.infer<typeof portalAgendaItemSchema>
export type ProfessionalAgendaResponse = z.infer<typeof portalAgendaResponseSchema>
export type ProfessionalLinkedService = z.infer<typeof portalLinkedServiceSchema>
export type ProfessionalServicesResponse = z.infer<typeof portalServicesResponseSchema>

export type ProfessionalAccessFailureKind =
  | 'unauthenticated'
  | 'forbidden-or-inactive'
  | 'inactive-profile'
  | 'technical-error'

export interface ProfessionalAccessDiagnosis {
  readonly kind: ProfessionalAccessFailureKind
  readonly title: string
  readonly description: string
}

/**
 * Classifica falhas de leitura do portal profissional sem inventar saldo zero.
 * Distingue 401 (sessão expirada), 403/inativa (acesso revogado/inativado) e erro técnico.
 */
export function classifyProfessionalPortalFailure(
  state: ReadState<ProfessionalPortalMe>,
): ProfessionalAccessDiagnosis | null {
  if ('value' in state && state.value.profissional.ativo === false) {
    return {
      kind: 'inactive-profile',
      title: 'Cadastro profissional inativo',
      description:
        'Seu vínculo profissional está inativo neste salão. Fale com a gestão para reativar seu acesso.',
    }
  }

  if (state.status !== 'error' && state.status !== 'stale') {
    return null
  }

  const err = state.error
  if (err instanceof HttpError) {
    if (err.kind === 'unauthenticated') {
      return {
        kind: 'unauthenticated',
        title: 'Sessão expirada',
        description: 'Sua sessão expirou. Entre novamente para acessar seu portal.',
      }
    }
    if (err.kind === 'forbidden') {
      return {
        kind: 'forbidden-or-inactive',
        title: 'Acesso indisponível',
        description:
          'Seu acesso profissional foi desativado ou não possui permissão para esta consulta.',
      }
    }
  }

  return {
    kind: 'technical-error',
    title: 'Não foi possível carregar o portal',
    description: err.message || 'Ocorreu uma falha técnica ao consultar os dados.',
  }
}

export function buildPersonalBookingPath(me: ProfessionalPortalMe): string {
  const slug = encodeURIComponent(me.salao.slug)
  const profId = encodeURIComponent(me.profissional.id)
  return `/${slug}/agendar?profissional=${profId}`
}

export function loadProfessionalPortalMe(signal?: AbortSignal): Promise<ProfessionalPortalMe> {
  return requestJson('/api/profissional/me', value => portalMeSchema.parse(value), { signal })
}

export function loadProfessionalAgendaByDate(
  civilDate: string,
  signal?: AbortSignal,
): Promise<ProfessionalAgendaResponse> {
  if (!dateStr.safeParse(civilDate).success) {
    return Promise.reject(new RangeError('Data civil inválida'))
  }
  const query = new URLSearchParams({ data: civilDate })
  return requestJson(
    `/api/profissional/agenda?${query.toString()}`,
    value => portalAgendaResponseSchema.parse(value),
    { signal },
  )
}

export function loadProfessionalAgendaByPeriod(
  params: { inicio: string; fim: string },
  signal?: AbortSignal,
): Promise<ProfessionalAgendaResponse> {
  if (
    !dateStr.safeParse(params.inicio).success ||
    !dateStr.safeParse(params.fim).success ||
    params.inicio > params.fim
  ) {
    return Promise.reject(
      new RangeError('A data final deve ser igual ou posterior à data inicial.'),
    )
  }
  const query = new URLSearchParams({ inicio: params.inicio, fim: params.fim })
  return requestJson(
    `/api/profissional/agenda?${query.toString()}`,
    value => portalAgendaResponseSchema.parse(value),
    { signal },
  )
}

export function loadProfessionalServices(
  signal?: AbortSignal,
): Promise<ProfessionalServicesResponse> {
  return requestJson(
    '/api/profissional/servicos',
    value => portalServicesResponseSchema.parse(value),
    { signal },
  )
}
