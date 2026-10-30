'use client'

import { z } from 'zod'

import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'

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

/** Ganhos da profissional logada. Ao vivo: `atendimento.concluido` e `repasse.registrado` invalidam a família `ganhos`. */
export function useGanhos(salaoId: string, periodo: PeriodoDeGanhos, refData: string | null) {
  const consulta = useLiveQuery({
    queryKey: qk.ganhos.resumo(salaoId, { periodo, ref: refData ?? '' }),
    queryFn: ({ signal }) =>
      requestJson(
        `/api/profissional/ganhos?periodo=${periodo}&ref=${encodeURIComponent(refData ?? '')}`,
        decodificarGanhos,
        { signal, cache: 'no-store' },
      ),
    enabled: refData !== null,
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}
