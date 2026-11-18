import { z } from 'zod'

import { enviarJson, FinanceiroApiError } from '../../repasses/api/repasses-contract'
import { HttpError } from '@/features/shared/http/http-error'

/**
 * Despesas do mês e recorrentes (UI-06 § v3, M5.UI-REPASSES-DESPESAS; lab `desk-30`, `desk-31`).
 * Contratos M5.BE-DESPESAS: `GET/POST /api/financeiro/despesas`, `GET/POST /api/financeiro/despesas/recorrentes`
 * e `POST /api/financeiro/despesas/recorrentes/processar`. Totais (mês, fixas, variáveis) vêm do servidor.
 */

export const ORIGENS = ['gaveta', 'pix', 'cartao'] as const
export type Origem = (typeof ORIGENS)[number]
export type TipoDespesa = 'fixa' | 'variavel'

const despesaSchema = z.object({
  id: z.string().min(1),
  descricao: z.string(),
  valor: z.number(),
  origem: z.string(),
  tipo: z.string(),
  categoria: z.string().optional(),
  competencia: z.string(),
  pagaEm: z.string().nullable(),
  recorrenteId: z.string().nullable(),
  criadaEm: z.string(),
})
export type DespesaDoMes = z.infer<typeof despesaSchema>

const despesasDoMesSchema = z.object({
  itens: z.array(despesaSchema),
  total: z.number(),
  porTipo: z.object({ fixa: z.number(), variavel: z.number() }),
  lembretes: z.array(z.object({ recorrenteId: z.string(), descricao: z.string(), dia: z.number().int() })),
})
export type DespesasDoMes = z.infer<typeof despesasDoMesSchema>
export const decodificarDespesasDoMes = (v: unknown): DespesasDoMes => despesasDoMesSchema.parse(v)

const recorrenteSchema = z.object({
  id: z.string().min(1),
  descricao: z.string(),
  valor: z.number().nullable(),
  diaDoMes: z.number().int(),
  origem: z.string(),
  ativa: z.boolean(),
})
export type Recorrente = z.infer<typeof recorrenteSchema>
export const decodificarRecorrentes = (v: unknown): Recorrente[] => z.array(recorrenteSchema).parse(v)

// ---------- textos do lab ----------

export const ORIGEM_ROTULO: Record<Origem, string> = { gaveta: 'Dinheiro da gaveta', pix: 'Pix', cartao: 'Cartão' }
export const rotuloOrigem = (o: string) => ORIGEM_ROTULO[o as Origem] ?? o

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** `2026-10` → "outubro". */
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1] ?? mes
/** `2026-10-05` → "05/10". */
export const diaMes = (data: string | null) => (data ? `${data.slice(8, 10)}/${data.slice(5, 7)}` : '—')

// ---------- escrita ----------

export interface LancarDespesaPedido {
  descricao: string
  valor: number
  origem: Origem
  tipo: TipoDespesa
  categoria?: string
  competencia: string
  pagaEm: string
}

export const lancarDespesa = (pedido: LancarDespesaPedido, chave: string, signal?: AbortSignal) =>
  enviarJson('/api/financeiro/despesas', pedido, chave, (v) => despesaSchema.parse(v), signal)

/**
 * "Lançar e repetir todo mês": cadastra a recorrente e pede ao servidor para lançar as vencidas. Assim a
 * despesa deste mês nasce ligada à recorrente e a rotina diária não lança de novo.
 */
export async function lancarRecorrente(
  pedido: { descricao: string; valor: number; origem: Origem; diaDoMes: number; categoria?: string },
  chave: string,
  signal?: AbortSignal,
): Promise<Recorrente> {
  const r = await enviarJson('/api/financeiro/despesas/recorrentes', { ...pedido, ativa: true }, chave, (v) => recorrenteSchema.parse(v), signal)
  await enviarJson('/api/financeiro/despesas/recorrentes/processar', undefined, `${chave}:processar`, (v) => v, signal)
  return r
}

export function explicarRecusaDaDespesa(erro: Error | null): string {
  if (erro instanceof FinanceiroApiError && erro.kind === 'validation') return 'Confira a descrição e o valor e tente de novo.'
  if (erro instanceof HttpError) {
    if (erro.kind === 'forbidden') return 'Só a gestora lança despesas.'
    if (erro.kind === 'network') return 'Sem conexão. Nada foi lançado: tente de novo.'
  }
  return 'Não foi possível lançar a despesa agora. Tente de novo.'
}

/** Categorias de despesa do salão (Configurações › Dinheiro); "Outros" sempre existe no servidor. */
export const decodificarCategorias = (v: unknown): string[] =>
  z.object({ categoriasDespesa: z.array(z.string()).default([]) }).passthrough().parse(v).categoriasDespesa
