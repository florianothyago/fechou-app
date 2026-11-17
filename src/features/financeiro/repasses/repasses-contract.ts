import { z } from 'zod'

import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'

/**
 * Repasses, extrato e estorno (UI-06 § v3, M5.UI-REPASSES-DESPESAS; lab `desk-27`, `desk-28`, `desk-29`).
 * Contratos: `GET /api/financeiro/repasses` e `GET /api/saldos` (M5.BE-REPASSE), `POST /api/saldos/pagar`,
 * `GET /api/financeiro/movimentos` (FIN-MOVEMENTS) e `POST /api/transacoes/[id]/estornar`.
 * O servidor decide saldo, parcial e estorno; a tela só mostra e envia a intenção.
 */

const ref = z.object({ id: z.string().min(1), nome: z.string() })

const regraSchema = z.object({
  frequencia: z.enum(['diaria', 'semanal', 'quinzenal', 'mensal']),
  diaSemana: z.number().int().min(0).max(6).nullable(),
  hora: z.string(),
  diasMes: z.array(z.number().int()),
})
export type RegraRepasse = z.infer<typeof regraSchema>

const repasseSchema = z.object({
  profissional: ref,
  saldoAPagar: z.number(),
  forma: z.string(),
  regra: regraSchema.nullable(),
  proximoRepasse: z.object({ quando: z.string(), regra: z.string() }).nullable(),
  chavePix: z.string().nullable().optional(),
  ultimoRepasse: z.object({ em: z.string(), valor: z.number() }).nullable().optional(),
  origemSaldo: z.string().optional(),
  aluguel: z.object({ valor: z.number(), pagoNoMes: z.boolean() }).nullable().optional(),
})
export type RepasseDaProfissional = z.infer<typeof repasseSchema>

const saldosSchema = z.object({
  profissionais: z.array(
    z.object({ profissionalId: z.string().min(1), nome: z.string(), tipoVinculo: z.string(), geraFinanceiro: z.boolean(), saldoAPagar: z.number() }),
  ),
  totalGeral: z.number(),
})
export type Saldos = z.infer<typeof saldosSchema>

export const decodificarRepasses = (v: unknown): RepasseDaProfissional[] => z.array(repasseSchema).parse(v)
export const decodificarSaldos = (v: unknown): Saldos => saldosSchema.parse(v)

const movimentoSchema = z.object({
  id: z.string().min(1),
  kind: z.string(),
  amount: z.number(),
  occurredAt: z.string(),
  profissionalId: z.string().nullable(),
  agendamentoId: z.string().nullable(),
  estornoDeId: z.string().nullable(),
  reversed: z.boolean(),
  canReverse: z.boolean(),
  description: z.string(),
})
export type Movimento = z.infer<typeof movimentoSchema>

const movimentosSchema = z.object({ unit: z.literal('BRL'), items: z.array(movimentoSchema), nextCursor: z.string().nullable() })
export type PaginaDeMovimentos = z.infer<typeof movimentosSchema>
export const decodificarMovimentos = (v: unknown): PaginaDeMovimentos => movimentosSchema.parse(v)

const reciboRepasseSchema = z.object({ profissional: z.string(), valorRepasse: z.number(), saldoRestante: z.number() })
export type ReciboRepasse = z.infer<typeof reciboRepasseSchema>

// ---------- textos do lab ----------

const VINCULO: Record<string, string> = {
  comissionada: 'Comissionada',
  assistente: 'Assistente',
  sublocada: 'Sublocada',
}
export const rotuloVinculo = (tipo: string | null) => (tipo ? (VINCULO[tipo] ?? tipo.charAt(0).toUpperCase() + tipo.slice(1)) : '—')

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** "Diário · 17:00 · Pix", "Semanal · sexta · Pix", "Quinzenal · dias 1 e 16 · Pix", "Mensal · dia 1 · Pix". */
export function textoDaRegra(regra: RegraRepasse | null): string {
  if (!regra) return 'Sem regra · Pix'
  if (regra.frequencia === 'diaria') return `Diário · ${regra.hora} · Pix`
  if (regra.frequencia === 'semanal') return `Semanal · ${regra.diaSemana === null ? '—' : DIAS[regra.diaSemana]} · Pix`
  const dias = regra.diasMes.join(' e ')
  return regra.frequencia === 'quinzenal' ? `Quinzenal · dias ${dias} · Pix` : `Mensal · dia ${dias} · Pix`
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** `2026-10-30T18:00` (data e hora civis do salão) → "sex, 30 out · 18:00". */
export function quandoCivil(civil: string): string {
  const [data, hora] = civil.split('T')
  const [a, m, d] = data.split('-').map(Number)
  const semana = SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
  return `${semana}, ${d} ${MESES[m - 1]}${hora ? ` · ${hora.slice(0, 5)}` : ''}`
}

/** Tipo do lançamento no extrato, nos termos do lab. */
export function tipoDoMovimento(m: Movimento): string {
  if (m.kind === 'estorno') return 'estorno'
  if (m.kind === 'pagamento_profissional') return 'repasse · Pix'
  if (m.kind === 'comissao_profissional') return /gorjeta/i.test(m.description) ? 'gorjeta (100% dela)' : 'comissão'
  return m.kind.replace(/_/g, ' ')
}

/**
 * Valor do extrato do ponto de vista da profissional. O ledger guarda a visão do salão (comissão e repasse com
 * sinal negativo); aqui comissão/crédito entra como `+` e repasse como `−`. Estorno inverte a linha original:
 * de comissão vira `−`, de repasse vira `+` (sem a original na lista, assume o de comissão).
 */
export function valorDoExtrato(m: Movimento, todos: readonly Movimento[]): number {
  const abs = Math.abs(m.amount)
  if (m.kind === 'comissao_profissional') return abs
  if (m.kind === 'pagamento_profissional') return -abs
  if (m.kind === 'estorno') {
    const original = m.estornoDeId ? todos.find((x) => x.id === m.estornoDeId) : undefined
    return original?.kind === 'pagamento_profissional' ? abs : -abs
  }
  return m.amount
}

// ---------- escrita ----------

/** Recusa do servidor com o código e a mensagem segura do domínio (ex.: "Valor excede o saldo disponivel"). */
export class FinanceiroApiError extends HttpError {
  constructor(
    kind: HttpError['kind'],
    status: number | undefined,
    readonly codigo: string | null,
    readonly mensagem: string | null,
  ) {
    super(kind, status)
  }
}

/** POST JSON com chave de idempotência; erro 4xx guarda só `code` e `erro` do corpo. */
export async function enviarJson<T>(url: string, corpo: unknown, chave: string, decodificar: (v: unknown) => T, signal?: AbortSignal): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': chave },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      cache: 'no-store',
      signal,
    })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (!resposta.ok) {
    let codigo: string | null = null
    let mensagem: string | null = null
    if (resposta.status < 500) {
      try {
        const c = (await resposta.json()) as { code?: unknown; erro?: unknown }
        if (typeof c?.code === 'string') codigo = c.code
        if (typeof c?.erro === 'string') mensagem = c.erro
      } catch {
        codigo = null
      }
    }
    throw new FinanceiroApiError(httpErrorForStatus(resposta.status).kind, resposta.status, codigo, mensagem)
  }
  try {
    return decodificar(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

export const registrarRepasse = (pedido: { profissionalId: string; valor: number }, chave: string, signal?: AbortSignal) =>
  enviarJson('/api/saldos/pagar', pedido, chave, (v) => reciboRepasseSchema.parse(v), signal)

export const estornarMovimento = (id: string, chave: string, signal?: AbortSignal) =>
  enviarJson(`/api/transacoes/${encodeURIComponent(id)}/estornar`, undefined, chave, (v) => v, signal)

/** Mensagem da recusa do repasse; acima do saldo (ou saldo já pago por outra tela) explica sem duplicar nada. */
export function explicarRecusaDoRepasse(erro: Error | null): string {
  if (erro instanceof FinanceiroApiError && erro.kind === 'validation') {
    if (erro.mensagem && /excede|insuficiente/i.test(erro.mensagem)) {
      return 'O valor passa do que está a pagar agora. Se outra pessoa registrou um repasse, o saldo já foi atualizado; nada foi duplicado.'
    }
    return 'Informe um valor maior que zero.'
  }
  if (erro instanceof HttpError) {
    if (erro.kind === 'not-found') return 'Profissional sem saldo a pagar.'
    if (erro.kind === 'forbidden') return 'Só a gestora registra repasses.'
    if (erro.kind === 'network') return 'Sem conexão. Nada foi registrado: tente de novo.'
  }
  return 'Não foi possível registrar o repasse agora. Tente de novo.'
}

export function explicarRecusaDoEstorno(erro: Error | null): string {
  if (erro instanceof FinanceiroApiError) {
    if (erro.kind === 'conflict') return 'Esta linha já foi estornada ou é um estorno.'
    if (erro.kind === 'validation') return 'O saldo atual não permite este estorno.'
  }
  if (erro instanceof HttpError && erro.kind === 'forbidden') return 'Só a gestora faz estornos.'
  return 'Não foi possível estornar agora. Tente de novo.'
}
