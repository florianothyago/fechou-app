import { z } from 'zod'


/**
 * `GET /api/profissional/ganhos?periodo=dia|semana|mes&ref=YYYY-MM-DD` (API-CONTRACTS § M4, papel R).
 * Só a parte da profissional: não há divisão nem parte do salão no contrato (BR-FIN-010). Valores em reais,
 * já calculados no servidor; a tela só formata.
 */
const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const civilDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)
const ref = z.object({ id: z.string().min(1), nome: z.string() })
const valor = z.number().finite()

const ganhosSchema = z.object({
  periodo: z.object({ de: civilDate, ate: civilDate }),
  total: valor,
  comissoes: valor,
  gorjetas: valor,
  atendimentos: z.number().int().nonnegative(),
  previstoRestanteHoje: valor.optional(),
  previsaoAteFimDoDia: valor.optional(),
  atendimentosTotaisDia: z.number().int().nonnegative().optional(),
  serie: z.array(z.object({ data: civilDate, total: valor })),
  /** Só em `periodo=mes`: dias 1–7, 8–14, 15–21, 22–28 e 29–fim, somados no servidor. */
  serieSemanal: z.array(z.object({ semana: z.number().int().min(1).max(5), inicio: civilDate, fim: civilDate, valor })).optional(),
  recibos: z.array(
    z.object({ agendamentoId: z.string().min(1), data: civilDateTime, cliente: ref, servico: ref, minhaParte: valor, gorjeta: valor }),
  ),
  saldoAPagar: valor,
  proximoRepasse: z.object({ quando: civilDateTime, regra: z.string() }).nullable(),
})

export type Ganhos = z.infer<typeof ganhosSchema>
export type ReciboDeGanhos = Ganhos['recibos'][number]
export type PeriodoDeGanhos = 'dia' | 'semana' | 'mes'

export function decodificarGanhos(entrada: unknown): Ganhos {
  return ganhosSchema.parse(entrada)
}

