import { z } from 'zod'
import { requestJson } from '@/features/shared/http/request-json'
import type { CommandPayload } from '@/features/shared/commands/command-intent'

const money = z.number().finite().nonnegative()
const saldoSchema = z.object({
  profissionalId: z.string().min(1), nome: z.string(), tipoVinculo: z.string(),
  geraFinanceiro: z.boolean(), saldoAPagar: money,
})
const balancesSchema = z.object({ profissionais: z.array(saldoSchema), totalGeral: money })
const historySchema = z.object({
  itens: z.array(z.object({ id: z.string(), data: z.string(), horario: z.string(), cliente: z.string(), profissional: z.string(), servico: z.string(), valor: money, formaPagamento: z.string(), formaLabel: z.string() })),
  resumoDiario: z.array(z.object({ dia: z.string(), total: money })),
  total: money, quantidade: z.number().int().nonnegative(), unit: z.literal('BRL'),
  series: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), total: money })),
  period: z.object({ fromInclusive: z.string(), toExclusive: z.string(), basis: z.enum(['appointment-civil', 'settlement-instant']), timeZone: z.string().nullable() }),
})
const summarySchema = z.object({
  faturamentoBruto: money,
  lucroSalao: z.number().finite(),
  quantidadeAtendimentos: z.number().int().nonnegative(),
  mes: z.object({ faturamentoBruto: money, quantidadeAtendimentos: z.number().int().nonnegative() }),
})
const paymentSchema = z.object({ profissional: z.string(), valorRepasse: money.positive(), saldoRestante: money })
export type BalanceItem = z.infer<typeof saldoSchema>
export type PaymentReceipt = z.infer<typeof paymentSchema>
export type FinancialHistory = z.infer<typeof historySchema>
export type FinancialSummary = z.infer<typeof summarySchema>
export const loadSummary = (signal?: AbortSignal) => requestJson('/api/resumo', value => summarySchema.parse(value), { signal })
export const loadBalances = (signal?: AbortSignal) => requestJson('/api/saldos', value => balancesSchema.parse(value), { signal })
export const loadHistory = (period: 'semana' | 'mes' | 'ano', signal?: AbortSignal) =>
  requestJson(`/api/historico?periodo=${period}`, value => historySchema.parse(value), { signal })
export function payProfessional(payload: Readonly<CommandPayload>, key: string, signal: AbortSignal): Promise<PaymentReceipt> {
  return requestJson('/api/saldos/pagar', value => paymentSchema.parse(value), {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(payload), signal,
  })
}
