import { z } from 'zod'

export const visaoGeralSchema = z.object({
  periodo: z.object({
    de: z.string(),
    ate: z.string(),
    basis: z.literal('appointment-civil'),
    timeZone: z.string().nullable(),
  }),
  indicadores: z.object({
    faturamento: z.number(),
    ticketMedio: z.number(),
    atendimentos: z.number(),
    ocupacaoPct: z.number(),
    resultado: z.number(),
    variacaoPct: z.object({
      faturamento: z.number().nullable(),
      ticketMedio: z.number().nullable(),
      atendimentos: z.number().nullable(),
      ocupacaoPct: z.number().nullable(),
    }),
  }),
  acumulado: z.array(
    z.object({
      data: z.string(),
      realizado: z.number().nullable(),
      previsto: z.number().nullable(),
    }),
  ),
  meta: z.number().nullable(),
  servicos: z.array(
    z.object({
      servico: z.object({
        id: z.string(),
        nome: z.string(),
      }),
      faturamento: z.number(),
      atendimentos: z.number(),
    }),
  ),
  profissionais: z.array(
    z.object({
      profissional: z.object({
        id: z.string(),
        nome: z.string(),
      }),
      faturamento: z.number(),
      atendimentos: z.number(),
      ocupacaoPct: z.number(),
    }),
  ),
  clientes: z.object({
    novas: z.number(),
    retorno: z.number(),
    sumidas: z.number(),
  }),
  ocupacaoPorHora: z.array(
    z.object({
      diaSemana: z.number(),
      hora: z.number(),
      pct: z.number(),
    }),
  ),
  despesasPorTipo: z.object({
    fixa: z.number(),
    variavel: z.number(),
  }),
})

export type VisaoGeral = z.infer<typeof visaoGeralSchema>
export const decodificarVisaoGeral = (v: unknown): VisaoGeral => visaoGeralSchema.parse(v)
