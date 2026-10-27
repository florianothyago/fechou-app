import { z } from 'zod'
import { requestJson } from '@/features/shared/http/request-json'

const money = z.number().finite().nonnegative()
const positiveMinutes = z.number().int().positive()
const nonNegativeMinutes = z.number().int().nonnegative()

const catalogRuleSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  percentualA: z.number().finite().min(0).max(100),
  percentualB: z.number().finite().min(0).max(100),
  percentualC: z.number().finite().min(0).max(100),
  tipo: z.string().optional(),
  tipoId: z.string().optional(),
  tipoNome: z.string().optional(),
})

const catalogUpsellSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  preco: money,
  duracaoMinutos: nonNegativeMinutes,
  modoComissao: z.string().min(1),
  valorFixo: money,
  reguas: z.array(catalogRuleSchema).optional(),
})

const catalogProfessionalSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  tipoVinculo: z.string().min(1),
  geraFinanceiro: z.boolean(),
  aluguelMensal: money,
})

const catalogServiceSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  precoBase: z.number().finite().positive(),
  duracaoMinutos: positiveMinutes,
  upsells: z.array(catalogUpsellSchema).optional(),
  reguas: z.array(catalogRuleSchema).optional(),
})

export type CatalogProfessionalDTO = z.infer<typeof catalogProfessionalSchema>
export type CatalogServiceDTO = z.infer<typeof catalogServiceSchema>
export type CatalogUpsellDTO = z.infer<typeof catalogUpsellSchema>
export type CatalogRuleDTO = z.infer<typeof catalogRuleSchema>

export interface CatalogProfessionalFormInput {
  id?: string
  nome: string
  tipoVinculo: 'comissionada' | 'sublocada'
  aluguelMensal?: number
}

export interface CatalogServiceFormInput {
  id?: string
  nome: string
  precoBase: number
  duracaoMinutos: number
  fornecedorId?: string
}

export interface CatalogUpsellFormInput {
  id?: string
  servicoId?: string
  nome: string
  preco: number
  duracaoMinutos: number
  modoComissao: 'herda' | 'proprio' | 'fixo'
  valorFixo?: number
}

export interface CatalogRuleFormInput {
  id?: string
  tipo: 'servico' | 'adicional'
  tipoId: string
  nome: string
  percentualA: number
  percentualB: number
  percentualC: number
}

export interface CatalogEntityFormProps<TValue, TOptions = Record<string, never>> {
  initialValue: TValue
  options?: TOptions
  mode: 'create' | 'edit'
  submitting?: boolean
  serverError?: string | null
  onSubmit: (value: TValue) => void | Promise<void>
  onCancel?: () => void
}

export function loadCatalogProfessionals(signal?: AbortSignal): Promise<CatalogProfessionalDTO[]> {
  return requestJson(
    '/api/profissionais',
    value => z.array(catalogProfessionalSchema).parse(value),
    { signal },
  )
}

export function loadCatalogServices(signal?: AbortSignal): Promise<CatalogServiceDTO[]> {
  return requestJson(
    '/api/servicos',
    value => z.array(catalogServiceSchema).parse(value),
    { signal },
  )
}

export function saveCatalogProfessional(
  input: CatalogProfessionalFormInput,
  mode: 'create' | 'edit',
  signal?: AbortSignal,
): Promise<CatalogProfessionalDTO> {
  return requestJson(
    '/api/profissionais',
    value => catalogProfessionalSchema.parse(value),
    {
      method: mode === 'edit' ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    },
  )
}

export function saveCatalogService(
  input: CatalogServiceFormInput,
  mode: 'create' | 'edit',
  signal?: AbortSignal,
): Promise<CatalogServiceDTO> {
  return requestJson(
    '/api/servicos',
    value => catalogServiceSchema.parse(value),
    {
      method: mode === 'edit' ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    },
  )
}
