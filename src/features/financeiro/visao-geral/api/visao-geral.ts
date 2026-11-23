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
    retornoPct: z.number().optional(),
    horasLivresRestantes: z.number().optional(),
    variacaoPct: z.object({
      faturamento: z.number().nullable(),
      ticketMedio: z.number().nullable(),
      atendimentos: z.number().nullable(),
      ocupacaoPct: z.number().nullable(),
    }),
    series: z
      .object({
        resultado: z.array(z.number()),
        ticketMedio: z.array(z.number()),
        retorno: z.array(z.number()),
      })
      .optional(),
  }),
  acumulado: z.array(
    z.object({
      data: z.string(),
      realizado: z.number().nullable(),
      previsto: z.number().nullable(),
    }),
  ),
  acumuladoAnterior: z.array(z.object({ data: z.string(), realizado: z.number() })).optional(),
  meta: z.number().nullable(),
  divisaoReceita: z
    .object({
      faturamentoBruto: z.number(),
      comissoesEquipe: z.number(),
      aluguelSublocadas: z.number(),
      despesasFixas: z.number(),
      despesasVariaveis: z.number(),
      resultadoSalao: z.number(),
      margemPct: z.number(),
    })
    .optional(),
  servicos: z.array(
    z.object({
      servico: z.object({
        id: z.string(),
        nome: z.string(),
      }),
      faturamento: z.number(),
      atendimentos: z.number(),
      liquidoSalao: z.number().optional(),
      margemSalaoPct: z.number().optional(),
    }),
  ),
  adicionaisResumo: z
    .object({
      percentualAtendimentos: z.number(),
      faturamentoTotal: z.number(),
    })
    .optional(),
  profissionais: z.array(
    z.object({
      profissional: z.object({
        id: z.string(),
        nome: z.string(),
      }),
      especialidade: z.string().nullable().optional(),
      faturamento: z.number(),
      atendimentos: z.number(),
      ocupacaoPct: z.number(),
      ticketMedio: z.number().optional(),
      retornoPct: z.number().optional(),
      variacaoPct: z.number().nullable().optional(),
    }),
  ),
  clientes: z.object({
    novas: z.number(),
    retorno: z.number(),
    sumidas: z.number(),
    serieMensal: z.array(z.object({ mes: z.string(), recorrentes: z.number(), novas: z.number() })).optional(),
    porOrigem: z.array(z.object({ origem: z.string(), quantidade: z.number(), pct: z.number() })).optional(),
    perdas: z
      .object({
        faltasQtd: z.number(),
        faltasValor: z.number(),
        canceladosQtd: z.number(),
        canceladosValor: z.number(),
        clientesReincidentesQtd: z.number(),
        faltasReincidentesQtd: z.number(),
      })
      .optional(),
  }),
  ocupacaoPorHora: z.array(
    z.object({
      diaSemana: z.number(),
      hora: z.number(),
      pct: z.number(),
    }),
  ),
  janelaOciosa: z
    .object({
      rotulo: z.string(),
      ocupacaoPct: z.number(),
      potencialReais: z.number(),
      diaSemana: z.number(),
      horaInicio: z.number(),
      horaFim: z.number(),
    })
    .nullable()
    .optional(),
  despesasPorTipo: z.object({
    fixa: z.number(),
    variavel: z.number(),
  }),
  despesasPorCategoria: z
    .array(z.object({ categoria: z.string(), tipo: z.string(), valor: z.number(), pct: z.number() }))
    .optional(),
})

export type VisaoGeral = z.infer<typeof visaoGeralSchema>
export const decodificarVisaoGeral = (v: unknown): VisaoGeral => visaoGeralSchema.parse(v)
