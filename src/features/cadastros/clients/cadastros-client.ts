import { z } from 'zod'
import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'
import { requestJson } from '@/features/shared/http/request-json'

/**
 * Cadastros da gestora (UI-01 § v3, M6.UI-CADASTROS). Leituras de M6.BE-CADASTROS-LEITURA; escritas v2/v3 já existentes.
 * Campos antigos continuam aceitos; o que a tela não usa não é lido.
 */

const ref = z.object({ id: z.string().min(1), nome: z.string() })
export type Ref = z.infer<typeof ref>

const reguaResumo = z.object({
  id: z.string().min(1),
  nome: z.string(),
  percentualA: z.number(),
  percentualB: z.number(),
  percentualC: z.number(),
})

const adicionalSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  preco: z.number(),
  duracaoMinutos: z.number(),
  modoComissao: z.string(),
  valorFixo: z.number(),
})

const servicoSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  categoria: z.string().nullable().optional(),
  descricaoVitrine: z.string().nullable().optional(),
  precoBase: z.number(),
  duracaoMinutos: z.number(),
  fotos: z.array(z.object({ id: z.string().min(1), url: z.string().nullable(), ordem: z.number() })).default([]),
  profissionais: z.array(ref).default([]),
  upsells: z.array(adicionalSchema).default([]),
  reguas: z.array(reguaResumo).default([]),
  ativo: z.boolean().optional(),
})
export type Servico = z.infer<typeof servicoSchema>
export type Adicional = z.infer<typeof adicionalSchema>

const reguaSchema = reguaResumo.extend({
  tipoId: z.string().nullable().optional(),
  servicos: z.array(ref).default([]),
})
export type Regua = z.infer<typeof reguaSchema>

const regraRepasseSchema = z.object({
  frequencia: z.string(),
  diaSemana: z.number().nullable(),
  hora: z.string().nullable(),
  diasMes: z.array(z.number()).optional(),
})
export type RegraRepasse = z.infer<typeof regraRepasseSchema>

const profissionalSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  tipoVinculo: z.string(),
  aluguelMensal: z.number(),
  whatsapp: z.string().nullable().optional(),
  especialidade: z.string().nullable().optional(),
  chavePix: z.string().nullable().optional(),
  servicoIds: z.array(z.string()).default([]),
  regraRepasse: regraRepasseSchema.nullable().optional(),
  apelido: z.string().nullable().optional(),
  aluguelVencimentoDia: z.number().int().min(1).max(31).nullable().optional(),
  ativo: z.boolean().optional(),
  linkPessoal: z.string().optional(),
  acesso: z
    .object({ status: z.enum(['usa_app', 'convite_enviado', 'sem_acesso']), conviteExpiraEm: z.string().nullable() })
    .optional(),
})
export type Profissional = z.infer<typeof profissionalSchema>

export function carregarServicos(signal?: AbortSignal): Promise<Servico[]> {
  return requestJson('/api/servicos?incluirInativos=1', (v) => z.array(servicoSchema).parse(v), { signal, cache: 'no-store' })
}

/** Só as réguas de serviço: as de adicional ficam no adicional (`modoComissao`). */
export function carregarReguas(signal?: AbortSignal): Promise<Regua[]> {
  return requestJson('/api/reguas', (v) => z.object({ servicos: z.array(reguaSchema) }).parse(v).servicos, {
    signal,
    cache: 'no-store',
  })
}

export function carregarProfissionais(signal?: AbortSignal): Promise<Profissional[]> {
  return requestJson('/api/profissionais?incluirInativos=1', (v) => z.array(profissionalSchema).parse(v), { signal, cache: 'no-store' })
}

// ---------- escritas ----------

/** Erro de escrita com a mensagem curta (`{ erro }`) e o código (`{ code }`) que o servidor devolve em 4xx. */
export class CadastrosApiError extends HttpError {
  constructor(
    kind: HttpError['kind'],
    status: number | undefined,
    readonly detalhe: string | null,
    readonly codigo: string | null,
  ) {
    super(kind, status)
  }
}

async function lerErro(resposta: Response): Promise<CadastrosApiError> {
  const base = httpErrorForStatus(resposta.status)
  let detalhe: string | null = null
  let codigo: string | null = null
  if (resposta.status < 500) {
    try {
      const corpo: unknown = await resposta.json()
      if (corpo && typeof corpo === 'object') {
        const { erro, code, codigo: c } = corpo as { erro?: unknown; code?: unknown; codigo?: unknown }
        if (typeof erro === 'string' && erro.trim()) detalhe = erro.trim().slice(0, 200)
        const cod = typeof c === 'string' ? c : code
        if (typeof cod === 'string' && cod.trim()) codigo = cod.trim()
      }
    } catch {
      detalhe = null
    }
  }
  return new CadastrosApiError(base.kind, resposta.status, detalhe, codigo)
}

async function enviar<T>(
  caminho: string,
  metodo: 'POST' | 'PUT' | 'DELETE',
  corpo: unknown,
  decodificar: (v: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers: corpo === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      cache: 'no-store',
      signal,
    })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (!resposta.ok) throw await lerErro(resposta)
  try {
    return decodificar(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

const comId = z.object({ id: z.string().min(1) }).passthrough()
const ok = (v: unknown) => v

export interface DadosServico {
  nome: string
  categoria: string | null
  precoBase: number
  duracaoMinutos: number
}

export function criarServico(dados: DadosServico, signal?: AbortSignal) {
  return enviar('/api/servicos', 'POST', dados, (v) => comId.parse(v).id, signal)
}

export function atualizarServico(id: string, dados: DadosServico, signal?: AbortSignal) {
  return enviar('/api/servicos', 'PUT', { id, ...dados }, ok, signal)
}

/** Inativar: some da vitrine e da agenda; o histórico continua. Recusado com agendamento pendente. */
export function inativarServico(id: string, signal?: AbortSignal) {
  return enviar(`/api/servicos?id=${encodeURIComponent(id)}`, 'DELETE', undefined, ok, signal)
}

/** Reativar serviço inativo (também usado pelo Desfazer do Inativar). */
export function reativarServico(id: string, signal?: AbortSignal) {
  return enviar('/api/servicos', 'PUT', { id, ativo: true }, ok, signal)
}

/** `servicoIds` substitui todos os vínculos da régua (régua do salão compartilhada). */
export function salvarRegua(
  dados: { id: string | null; nome: string; percentualA: number; percentualB: number; percentualC: number; servicoIds?: string[] },
  signal?: AbortSignal,
) {
  const { id, ...resto } = dados
  return id
    ? enviar('/api/reguas', 'PUT', { id, tipo: 'servico', ...resto }, (v) => comId.parse(v).id, signal)
    : enviar('/api/reguas', 'POST', { tipo: 'servico', servicoIds: [], ...resto }, (v) => comId.parse(v).id, signal)
}

export function vincularRegua(id: string, servicoIds: string[], signal?: AbortSignal) {
  return enviar('/api/reguas', 'PUT', { id, tipo: 'servico', servicoIds }, ok, signal)
}

export interface DadosProfissional {
  nome: string
  whatsapp: string | null
  especialidade: string | null
  chavePix?: string | null
  apelido: string | null
  tipoVinculo: 'comissionada' | 'sublocada'
  aluguelMensal: number
  aluguelVencimentoDia?: number
}

export function criarProfissional(dados: DadosProfissional, signal?: AbortSignal) {
  return enviar('/api/profissionais', 'POST', dados, (v) => comId.parse(v).id, signal)
}

export function atualizarProfissional(id: string, dados: DadosProfissional, signal?: AbortSignal) {
  return enviar('/api/profissionais', 'PUT', { id, ...dados }, ok, signal)
}

/** Inativar: some da agenda e do agendamento; histórico e saldo continuam. Recusado com agendamento pendente. */
export function inativarProfissional(id: string, signal?: AbortSignal) {
  return enviar(`/api/profissionais?id=${encodeURIComponent(id)}`, 'DELETE', undefined, ok, signal)
}

/** Reativar profissional inativa (também usado pelo Desfazer do Inativar). */
export function reativarProfissional(id: string, signal?: AbortSignal) {
  return enviar('/api/profissionais', 'PUT', { id, ativo: true }, ok, signal)
}

/** Habilitações: lista completa de serviços que a profissional faz. */
export function definirHabilitacoes(profissionalId: string, servicoIds: string[], signal?: AbortSignal) {
  return enviar(`/api/profissionais/${encodeURIComponent(profissionalId)}/servicos`, 'PUT', { servicoIds }, ok, signal)
}

export interface DadosRegraRepasse {
  frequencia: 'diaria' | 'semanal' | 'quinzenal' | 'mensal'
  diaSemana?: number
  hora?: string
  diasMes?: number[]
}

export function salvarRegraRepasse(profissionalId: string, regra: DadosRegraRepasse, signal?: AbortSignal) {
  return enviar(`/api/profissionais/${encodeURIComponent(profissionalId)}/regra-repasse`, 'PUT', regra, ok, signal)
}

/** O corpo também traz `token` (segredo do convite); só o link pronto é lido. */
export function convidarProfissional(profissionalId: string, email: string, signal?: AbortSignal) {
  return enviar('/api/profissionais/convite', 'POST', { profissionalId, email }, (v) => z.object({ conviteUrl: z.string().min(1) }).parse(v), signal)
}

/** Foto da vitrine (até 3 por serviço). O servidor recusa a 4ª com `409 LIMITE_FOTOS`. */
export async function enviarFoto(servicoId: string, arquivo: File, signal?: AbortSignal): Promise<{ id: string }> {
  const form = new FormData()
  form.append('arquivo', arquivo)
  form.append('autorizacao', 'true')
  let resposta: Response
  try {
    resposta = await fetch(`/api/servicos/${encodeURIComponent(servicoId)}/fotos`, { method: 'POST', body: form, cache: 'no-store', signal })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (!resposta.ok) throw await lerErro(resposta)
  try {
    return comId.parse(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

export function removerFoto(servicoId: string, fotoId: string, signal?: AbortSignal) {
  return enviar(`/api/servicos/${encodeURIComponent(servicoId)}/fotos/${encodeURIComponent(fotoId)}`, 'DELETE', undefined, ok, signal)
}

/** Texto para mostrar ao usuário a partir de qualquer erro de escrita. */
export function mensagemDeErro(erro: unknown, padrao = 'Não foi possível salvar. Tente de novo.'): string {
  if (erro instanceof CadastrosApiError) {
    if (erro.codigo === 'LIMITE_FOTOS') return 'Cada serviço aceita até 3 fotos. Remova uma para adicionar outra.'
    if (erro.detalhe) return erro.detalhe
  }
  if (erro instanceof HttpError && erro.kind === 'network') return 'Sem conexão. Confira a internet e tente de novo.'
  return padrao
}

// ---------- Adicionais (decisão de Thyago, 2026-11-03: Cadastros cria, edita e vincula) ----------

const adicionalComReguaSchema = adicionalSchema.extend({
  reguas: z.array(z.object({ id: z.string().min(1), percentualA: z.number(), percentualB: z.number(), percentualC: z.number() }).passthrough()).default([]),
})
export type AdicionalDoSalao = z.infer<typeof adicionalComReguaSchema>

export interface DadosAdicional {
  nome: string
  preco: number
  duracaoMinutos: number
  modoComissao: 'herda' | 'proprio' | 'fixo'
  valorFixo: number
}

export function carregarAdicionais(signal?: AbortSignal): Promise<AdicionalDoSalao[]> {
  return requestJson('/api/adicionais', (v) => z.array(adicionalComReguaSchema).parse(v), { signal })
}

/** Cria o adicional já vinculado ao serviço, na mesma transação do servidor. */
export function criarAdicionalNoServico(servicoId: string, dados: DadosAdicional, signal?: AbortSignal) {
  return enviar('/api/servicos/upsell', 'POST', { servicoId, ...dados }, (v) => comId.parse(v).id, signal)
}

export function vincularAdicional(servicoId: string, adicionalId: string, signal?: AbortSignal) {
  return enviar('/api/servicos/upsell', 'POST', { servicoId, adicionalId }, ok, signal)
}

export function desvincularAdicional(servicoId: string, adicionalId: string, signal?: AbortSignal) {
  const q = new URLSearchParams({ servicoId, adicionalId })
  return enviar(`/api/servicos/upsell?${q}`, 'DELETE', undefined, ok, signal)
}

export function atualizarAdicional(id: string, dados: DadosAdicional, signal?: AbortSignal) {
  return enviar('/api/adicionais', 'PUT', { id, ...dados }, ok, signal)
}

/** Régua própria do adicional: cria ou troca os percentuais. Soma 100% validada no servidor. */
export function salvarReguaDoAdicional(
  adicional: { id: string; nome: string; reguaId: string | null },
  p: { percentualA: number; percentualB: number; percentualC: number },
  signal?: AbortSignal,
) {
  return adicional.reguaId
    ? enviar('/api/reguas', 'PUT', { id: adicional.reguaId, tipo: 'adicional', nome: adicional.nome, ...p }, ok, signal)
    : enviar('/api/reguas', 'POST', { tipo: 'adicional', tipoId: adicional.id, nome: adicional.nome, ...p }, ok, signal)
}

