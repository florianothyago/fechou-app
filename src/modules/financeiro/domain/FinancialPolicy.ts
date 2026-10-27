import { ValidationError } from '@/shared/errors/domain-errors'
export const roundMoney = (v: number) => Math.round(v * 100) / 100
export function nonnegativeMoney(v: unknown): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(Math.round(n * 100)) || Math.round(n * 100) > 2147483647) throw new ValidationError('Valor monetário inválido')
  return roundMoney(n)
}
const moneyKeys = new Set(['valorTotal','valorCheio','descontoAplicado','gorjeta','valorGorjeta','fatiaA','fatiaB','fatiaC','totalProfissional','lucroSalao','valorRepasse','saldoRestante','valor'])
/** Explicit financial DTO conversion; unrelated JSON is never interpreted by db middleware. */
type FinancialJSON = string | number | boolean | null | FinancialJSON[] | { [key: string]: FinancialJSON | undefined }
export function financialSnapshot<T extends FinancialJSON | undefined>(value: T, direction: 'cents' | 'reais'): T {
  if (Array.isArray(value)) return value.map(v => financialSnapshot(v, direction)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,v]) => [key, moneyKeys.has(key) && typeof v === 'number' ? (direction === 'cents' ? Math.round(v * 100) : v / 100) : financialSnapshot(v, direction)])) as T
  return value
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
