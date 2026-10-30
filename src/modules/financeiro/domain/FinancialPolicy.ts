import { ValidationError } from '@/shared/errors/domain-errors'
import { z } from 'zod'

export const roundMoney = (v: number) => Math.round(v * 100) / 100
export function nonnegativeMoney(v: unknown): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(Math.round(n * 100)) || Math.round(n * 100) > 2147483647) throw new ValidationError('Valor monetário inválido')
  return roundMoney(n)
}
const moneyKeys = new Set(['valorTotal','valorCheio','descontoAplicado','gorjeta','valorGorjeta','fatiaA','fatiaB','fatiaC','totalProfissional','lucroSalao','valorRepasse','saldoRestante','valor'])
/** Explicit financial DTO conversion; unrelated JSON is never interpreted by db middleware. */
export type FinancialJSON = string | number | boolean | null | FinancialJSON[] | { [key: string]: FinancialJSON | undefined }
export function financialSnapshot<T extends FinancialJSON | undefined>(value: T, direction: 'cents' | 'reais'): T {
  if (Array.isArray(value)) return value.map(v => financialSnapshot(v, direction)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,v]) => [key, moneyKeys.has(key) && typeof v === 'number' ? (direction === 'cents' ? Math.round(v * 100) : v / 100) : financialSnapshot(v, direction)])) as T
  return value
}

export const closeResultSchema = z.object({
  proximoRepasse: z.object({quando:z.string(),regra:z.string()}).nullable().optional(),
  previewVersion: z.string().optional(),
  creditosProfissionais: z.array(z.object({ profissionalId: z.string(), valor: z.number() })).optional(),
  agendamentoId: z.string(),
  status: z.string(),
  valorTotal: z.number(),
  valorCheio: z.number(),
  descontoAplicado: z.number(),
  gorjeta: z.number(),
  formaPagamento: z.string(),
  reguaUsada: z.string(),
  comissao: z.object({
    fatiaA: z.number(),
    fatiaB: z.number(),
    fatiaC: z.number(),
    totalProfissional: z.number(),
    lucroSalao: z.number(),
  }),
})

export const paymentResultSchema = z.object({
  profissional: z.string(),
  valorRepasse: z.number(),
  saldoRestante: z.number(),
})

export const entryResultSchema = z.object({
  id: z.string(),
  valor: z.number(),
})

export const cashClosingResultSchema = z.object({
  id: z.string(),
  data: z.string(),
  totalCentavos: z.number().int(),
})

export const closeReceiptCodec = {
  encode(result: z.infer<typeof closeResultSchema>) {
    const validated = closeResultSchema.parse(result)
    return financialSnapshot(validated, 'cents')
  },
  decode(stored: unknown) {
    const inReais = financialSnapshot(stored as FinancialJSON, 'reais')
    return closeResultSchema.parse(inReais)
  },
}

export const paymentReceiptCodec = {
  encode(result: z.infer<typeof paymentResultSchema>) {
    const validated = paymentResultSchema.parse(result)
    return financialSnapshot(validated, 'cents')
  },
  decode(stored: unknown) {
    const inReais = financialSnapshot(stored as FinancialJSON, 'reais')
    return paymentResultSchema.parse(inReais)
  },
}

export const entryReceiptCodec = {
  encode(result: z.infer<typeof entryResultSchema>) {
    const validated = entryResultSchema.parse(result)
    return {
      id: validated.id,
      valor: Math.round(validated.valor * 100),
    }
  },
  decode(stored: unknown) {
    const inReais = financialSnapshot(stored as FinancialJSON, 'reais')
    return entryResultSchema.parse(inReais)
  },
}

export const cashClosingReceiptCodec = {
  encode(result: z.infer<typeof cashClosingResultSchema>) {
    const validated = cashClosingResultSchema.parse(result)
    return {
      id: validated.id,
      data: validated.data,
      totalCentavos: validated.totalCentavos,
    }
  },
  decode(stored: unknown) {
    return cashClosingResultSchema.parse(stored)
  },
}
export function applyTipAndAssistant(credits: Record<string, number>, executor: string, tip: number, assistantId?: string, fee = 0) {
  const result = { ...credits }
  if (fee > 0) {
    if (!assistantId || assistantId === executor || fee > (result[executor] ?? 0)) throw new ValidationError('Taxa de assistente inválida')
    result[executor] = roundMoney((result[executor] ?? 0) - fee)
    result[assistantId] = roundMoney((result[assistantId] ?? 0) + fee)
  }
  result[executor] = roundMoney((result[executor] ?? 0) + tip)
  return result
}

export interface PreviewDigestSnapshot {
  agendamentoId: string
  profissionalId: string
  profissionalTipoVinculo: string
  profissionalGeraFinanceiro: boolean
  servicoId: string
  servicoPrecoBase: number
  reguaAplicada: { id: string; nome: string; percentualA: number; percentualB: number; percentualC: number }
  valorPrincipalCobrado: number
  valorGorjeta: number
  fornecedorPrincipalId: string | null
  assistenteId: string | null
  taxaAssistente: number
  adicionais: ReadonlyArray<{
    adicionalId: string
    preco: number
    modoComissao: string
    valorFixo: number
    executanteId: string
    fornecedorId: string | null
    reguaPropria: { id: string; nome: string; percentualA: number; percentualB: number; percentualC: number } | null
  }>
}

export function buildPreviewDigestInput(snapshot: PreviewDigestSnapshot): string {
  const toCents = (v: number) => Math.round(v * 100)
  const toBps = (v: number) => Math.round(v * 100)
  const normalized = {
    agendamentoId: snapshot.agendamentoId,
    profissionalId: snapshot.profissionalId,
    profissionalTipoVinculo: snapshot.profissionalTipoVinculo,
    profissionalGeraFinanceiro: snapshot.profissionalGeraFinanceiro,
    servicoId: snapshot.servicoId,
    servicoPrecoBaseCents: toCents(snapshot.servicoPrecoBase),
    reguaAplicada: {
      id: snapshot.reguaAplicada.id,
      nome: snapshot.reguaAplicada.nome,
      percentualABps: toBps(snapshot.reguaAplicada.percentualA),
      percentualBBps: toBps(snapshot.reguaAplicada.percentualB),
      percentualCBps: toBps(snapshot.reguaAplicada.percentualC),
    },
    valorPrincipalCobradoCents: toCents(snapshot.valorPrincipalCobrado),
    valorGorjetaCents: toCents(snapshot.valorGorjeta),
    fornecedorPrincipalId: snapshot.fornecedorPrincipalId,
    assistenteId: snapshot.assistenteId,
    taxaAssistenteCents: toCents(snapshot.taxaAssistente),
    adicionais: [...snapshot.adicionais]
      .map(item => ({
        adicionalId: item.adicionalId,
        precoCents: toCents(item.preco),
        modoComissao: item.modoComissao,
        valorFixoCents: toCents(item.valorFixo),
        executanteId: item.executanteId,
        fornecedorId: item.fornecedorId,
        reguaPropria: item.reguaPropria
          ? {
              id: item.reguaPropria.id,
              nome: item.reguaPropria.nome,
              percentualABps: toBps(item.reguaPropria.percentualA),
              percentualBBps: toBps(item.reguaPropria.percentualB),
              percentualCBps: toBps(item.reguaPropria.percentualC),
            }
          : null,
      }))
      .sort((a, b) =>
        `${a.adicionalId}:${a.executanteId}:${a.fornecedorId ?? ''}`.localeCompare(
          `${b.adicionalId}:${b.executanteId}:${b.fornecedorId ?? ''}`,
        ),
      ),
  }
  return JSON.stringify(normalized)
}

export function validateExpectedPreviewVersion(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !/^pv1_[0-9a-f]{64}$/.test(value)) {
    throw new ValidationError('expectedPreviewVersion inválida')
  }
  return value
}

export interface MovementsCursor {
  createdAtIso: string
  id: string
}

export interface NormalizedMovementsQuery {
  limit: number
  cursor: MovementsCursor | null
  from: Date | null
  to: Date | null
}

export function encodeMovementsCursor(cursor: MovementsCursor): string {
  return Buffer.from(JSON.stringify({ v: 1, createdAtIso: cursor.createdAtIso, id: cursor.id }), 'utf8').toString('base64url')
}

export function decodeMovementsCursor(raw: string): MovementsCursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Record<string, unknown>
    if (
      parsed.v !== 1 ||
      typeof parsed.createdAtIso !== 'string' ||
      typeof parsed.id !== 'string' ||
      !parsed.id.trim() ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(parsed.createdAtIso)
    ) {
      throw new Error('invalid')
    }
    const date = new Date(parsed.createdAtIso)
    if (!Number.isFinite(date.getTime()) || date.toISOString() !== parsed.createdAtIso) {
      throw new Error('invalid')
    }
    return { createdAtIso: parsed.createdAtIso, id: parsed.id }
  } catch {
    throw new ValidationError('Cursor de paginação inválido')
  }
}

export function parseMovementsQuery(input: {
  cursor?: string
  limit?: string
  from?: string
  to?: string
}): NormalizedMovementsQuery {
  let limit = 50
  if (input.limit !== undefined && input.limit !== '') {
    if (!/^\d+$/.test(input.limit)) throw new ValidationError('limit deve ser inteiro entre 1 e 100')
    limit = Number(input.limit)
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new ValidationError('limit deve ser inteiro entre 1 e 100')
    }
  }

  const cursor = input.cursor !== undefined && input.cursor !== '' ? decodeMovementsCursor(input.cursor) : null

  const parseIso = (value: string | undefined, label: string): Date | null => {
    if (value === undefined || value === '') return null
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
      throw new ValidationError(`${label} inválido`)
    }
    const d = new Date(value)
    if (!Number.isFinite(d.getTime())) throw new ValidationError(`${label} inválido`)
    return d
  }

  const from = parseIso(input.from, 'from')
  const to = parseIso(input.to, 'to')
  if (from && to && from.getTime() > to.getTime()) {
    throw new ValidationError('Intervalo de datas inválido')
  }

  return { limit, cursor, from, to }
}

export function canReverseMovement(entry: {
  tipoMovimento: string
  valor: number
  profissionalId: string | null
  estornoDeId: string | null
  hasReversal: boolean
  currentProfessionalBalance: number | null
}): boolean {
  if (entry.estornoDeId !== null || entry.tipoMovimento === 'estorno' || entry.hasReversal) {
    return false
  }
  if (entry.profissionalId !== null) {
    const delta = entry.tipoMovimento === 'pagamento_profissional' ? -entry.valor : entry.valor
    const balance = entry.currentProfessionalBalance
    if (balance === null) return false
    if (delta < 0 && roundMoney(balance) < roundMoney(-delta)) {
      return false
    }
  }
  return true
}
