import { z } from 'zod'

const refSchema = z.object({ id: z.string().min(1), nome: z.string() })

export const profissionalMesSchema = z.object({
  profissional: refSchema,
  tipoVinculo: z.enum(['comissionada', 'sublocada']).optional(),
  atendimentos: z.number().int().nonnegative(),
  faturou: z.number(),
  ticketMedio: z.number(),
  parteDela: z.number(),
  ficouComSalao: z.number().optional(),
  faturouCentavos: z.number().optional(),
  ticketMedioCentavos: z.number().optional(),
  parteDelaCentavos: z.number().optional(),
})

const mesSchema = z.object({
  mes: z.string(),
  basis: z.literal('appointment-civil'),
  faturamento: z.number(),
  atendimentos: z.number().int().nonnegative().optional(),
  variacaoPct: z.number().nullable().optional(),
  comissoes: z.number(),
  gorjetas: z.number(),
  aluguelSublocadas: z.number(),
  despesas: z.object({ fixa: z.number(), variavel: z.number() }),
  resultado: z.number(),
  margemPct: z.number().optional(),
  faltaParaCobrirDespesas: z.number().optional(),
  repassesPagos: z.number(),
  saldoPendente: z.number(),
  ficouComSalao: z.number(),
  porProfissional: z.array(profissionalMesSchema).optional(),
  porDia: z.array(z.object({ data: z.string(), faturamento: z.number() })),
})
export type FinanceiroMes = z.infer<typeof mesSchema>
export const decodificarMes = (v: unknown): FinanceiroMes => mesSchema.parse(v)

/** Exportação CSV do mês (mesmo endpoint, `formato=csv`). */
export const urlCsvDoMes = (mes: string) => `/api/financeiro/mes?mes=${mes}&formato=csv`
