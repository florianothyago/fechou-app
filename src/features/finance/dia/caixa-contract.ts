import { z } from 'zod'

import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'

/**
 * Financeiro › Dia e fechamento do caixa (UI-06 § v3, M5.UI-DIA-CAIXA; lab `desk-25`, `desk-26`, `gm-06`).
 * Contrato `FinanceiroDia` (API-CONTRACTS § M5 e § M5.BE-CAIXA) e a lista de despesas do mês (M5.BE-DESPESAS).
 * O servidor calcula esperado e diferença; a tela só soma centavos para mostrar a prévia enquanto a gestora digita.
 */

export const FORMAS = ['dinheiro', 'pix', 'debito', 'credito_vista', 'credito_parcelado'] as const
export type Forma = (typeof FORMAS)[number]

const forma = z.enum(FORMAS)
const ref = z.object({ id: z.string().min(1), nome: z.string() })

const formaFechada = z.object({
  forma,
  esperado: z.number(),
  informado: z.number(),
  diferenca: z.number(),
  motivo: z.string().nullable(),
})

const financeiroDiaSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fechado: z.boolean(),
  entradas: z.array(z.object({ forma, valor: z.number(), quantidade: z.number().int().nonnegative() })),
  /** Caixas fechados antes do LAB não guardam estes campos. */
  pagamentos: z
    .array(
      z.object({
        pagamentoId: z.string().min(1),
        ocorridoEm: z.string(),
        cliente: ref,
        servico: ref,
        profissional: ref,
        forma,
        valor: z.number(),
        gorjeta: z.number(),
      }),
    )
    .optional(),
  recebido: z.object({ valor: z.number(), quantidade: z.number().int().nonnegative() }).optional(),
  gorjetas: z.number().optional(),
  despesasDia: z.array(z.object({ id: z.string(), descricao: z.string(), origem: z.string(), valor: z.number() })).optional(),
  despesasGaveta: z.number(),
  repasses: z.number(),
  comandasAbertas: z.array(
    z.object({
      agendamentoId: z.string().min(1),
      cliente: ref,
      profissional: ref,
      valorPrevisto: z.number(),
      servico: ref.optional(),
      /** `YYYY-MM-DDTHH:mm` do atendimento. */
      horario: z.string().optional(),
    }),
  ),
  trocoInicial: z.number(),
  esperado: z.array(z.object({ forma, valor: z.number() })),
  fechamento: z
    .object({ fechadoEm: z.string(), fechadoPor: ref, formas: z.array(formaFechada) })
    .nullable(),
  tardios: z.array(z.object({ pagamentoId: z.string().min(1), valor: z.number(), forma, ocorridoEm: z.string() })),
})
export type FinanceiroDia = z.infer<typeof financeiroDiaSchema>
export type FormaFechada = z.infer<typeof formaFechada>

export const decodificarDia = (v: unknown): FinanceiroDia => financeiroDiaSchema.parse(v)

const despesaSchema = z.object({
  id: z.string().min(1),
  descricao: z.string(),
  valor: z.number(),
  origem: z.string(),
  tipo: z.string(),
  pagaEm: z.string().nullable(),
})
export type Despesa = z.infer<typeof despesaSchema>

export const decodificarDespesas = (v: unknown): Despesa[] => z.object({ itens: z.array(despesaSchema) }).parse(v).itens

// ---------- textos do lab ----------

export const FORMA_ROTULO: Record<Forma, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  debito: 'Débito',
  credito_vista: 'Crédito à vista',
  credito_parcelado: 'Crédito parcelado',
}

export const FORMA_DICA: Record<Forma, string> = {
  dinheiro: 'conte a gaveta',
  pix: 'confira no extrato do banco',
  debito: 'confira no relatório da maquininha',
  credito_vista: 'confira no relatório da maquininha',
  credito_parcelado: 'confira no relatório da maquininha',
}

export const MOTIVOS = ['Troco errado', 'Despesa não lançada', 'Pagamento em outra forma', 'Não sei'] as const

export function origemDaDespesa(origem: string): string {
  if (origem === 'gaveta') return 'dinheiro da gaveta'
  if (origem === 'pix') return 'Pix'
  if (origem === 'cartao') return 'Cartão'
  return origem
}

// ---------- centavos (só para a prévia da conferência; o servidor decide) ----------

export const centavos = (reais: number) => Math.round(reais * 100)

/** `"1.250,50"`, `"1250.5"` ou `"80"` → reais; vazio ou inválido → `null`. */
export function lerValor(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$/g, '')
  if (!limpo) return null
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null
  return Number(normal)
}

/** `243` → `"243,00"` (valor do campo, sem R$). */
export const valorDoCampo = (reais: number) => reais.toFixed(2).replace('.', ',')

/** Diferença informado − esperado em reais, somada em centavos (sem erro de ponto flutuante). */
export const diferenca = (informado: number, esperado: number) => (centavos(informado) - centavos(esperado)) / 100

/** Total recebido no dia e quantidade de comandas, a partir das entradas por forma do servidor. */
export function recebidoDoDia(dia: FinanceiroDia): { valor: number; quantidade: number } {
  if (dia.recebido) return dia.recebido
  return {
    valor: dia.entradas.reduce((t, e) => t + centavos(e.valor), 0) / 100,
    quantidade: dia.entradas.reduce((t, e) => t + e.quantidade, 0),
  }
}

export const esperadoDe = (dia: FinanceiroDia, f: Forma) => dia.esperado.find((e) => e.forma === f)?.valor ?? 0

// ---------- escrita ----------

/** Recusa do servidor com o código (`MOTIVO_OBRIGATORIO`, `CAIXA_JA_FECHADO`). */
export class CaixaApiError extends HttpError {
  constructor(
    kind: HttpError['kind'],
    status: number | undefined,
    readonly codigo: string | null,
  ) {
    super(kind, status)
  }
}

export interface FecharCaixaPedido {
  data: string
  formas: Array<{ forma: Forma; informado: number }>
  motivo?: string
}

export async function fecharCaixa(pedido: FecharCaixaPedido, chave: string, signal?: AbortSignal): Promise<FinanceiroDia> {
  let resposta: Response
  try {
    resposta = await fetch('/api/financeiro/fechamento-caixa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': chave },
      body: JSON.stringify(pedido),
      cache: 'no-store',
      signal,
    })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (!resposta.ok) {
    let codigo: string | null = null
    if (resposta.status < 500) {
      try {
        const corpo = (await resposta.json()) as { code?: unknown; codigo?: unknown }
        const c = typeof corpo?.codigo === 'string' ? corpo.codigo : corpo?.code
        if (typeof c === 'string' && c.trim()) codigo = c.trim()
      } catch {
        codigo = null
      }
    }
    throw new CaixaApiError(httpErrorForStatus(resposta.status).kind, resposta.status, codigo)
  }
  try {
    return decodificarDia(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

export function explicarRecusaDoCaixa(erro: Error | null): string {
  if (erro instanceof CaixaApiError) {
    if (erro.codigo === 'MOTIVO_OBRIGATORIO') return 'Há diferença no caixa. Escolha o motivo antes de fechar.'
    if (erro.codigo === 'CAIXA_JA_FECHADO') return 'Este caixa já foi fechado. O registro foi atualizado.'
  }
  if (erro instanceof HttpError) {
    if (erro.kind === 'network') return 'Sem conexão. Nada foi perdido: tente de novo.'
    if (erro.kind === 'forbidden') return 'Só a gestora fecha o caixa.'
    if (erro.kind === 'validation') return 'Confira os valores informados e tente de novo.'
  }
  return 'Não foi possível fechar o caixa agora. Tente de novo.'
}

// ---------- prévia da conferência (servidor) ----------

const previaSchema = z.object({
  data: z.string(),
  formas: z.array(z.object({ forma, esperado: z.number(), informado: z.number(), diferenca: z.number() })),
})
export type PreviaConferencia = z.infer<typeof previaSchema>

/** `POST /api/financeiro/fechamento-caixa/previa`: esperado, informado e diferença por forma; não grava. */
export async function previaConferencia(
  pedido: { data: string; formas: Array<{ forma: Forma; informado: number }> },
  signal?: AbortSignal,
): Promise<PreviaConferencia> {
  let resposta: Response
  try {
    resposta = await fetch('/api/financeiro/fechamento-caixa/previa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(pedido),
      cache: 'no-store',
      signal,
    })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (!resposta.ok) throw new HttpError(httpErrorForStatus(resposta.status).kind, resposta.status)
  try {
    return previaSchema.parse(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}
