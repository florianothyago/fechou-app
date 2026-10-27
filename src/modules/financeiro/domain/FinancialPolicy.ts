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
