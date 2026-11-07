import { z } from 'zod'
import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'
import { requestJson } from '@/features/shared/http/request-json'

/** Seções que o backend conhece em `GET/PUT /api/configuracoes` (`configuracoes.ts`). */
export type ConfigSecao = 'salao' | 'horarios' | 'agenda-online' | 'mensagens' | 'dinheiro'

const inteiro = z.number().int()

// ---------- leitura por seção (PrismaConfiguracoesRepository.read) ----------

export const salaoSchema = z.object({
  id: z.string(),
  nome: z.string(),
  slug: z.string(),
  /** Endereço (até 200) e "como chegar" (até 500) vão para a vitrine e a confirmação da reserva. */
  endereco: z.string().nullable(),
  comoChegar: z.string().nullable(),
  /** WhatsApp do salão (só dígitos, 10–13) e Instagram (`@nome`), FID-02. */
  whatsapp: z.string().nullable(),
  instagram: z.string().nullable(),
  /** Destaques da vitrine: até 10, cada um com até 40 letras. */
  comodidades: z.array(z.string()),
  timeZone: z.string().nullable(),
  horaAbertura: inteiro,
  horaFechamento: inteiro,
  cicloRetornoPadraoDias: inteiro,
  cooldownPromoDias: inteiro,
  reativacaoAuto: z.boolean(),
})

export const horariosSchema = z.object({
  horarios: z.array(z.object({ diaSemana: inteiro, abreMin: inteiro.nullable(), fechaMin: inteiro.nullable() })),
  feriados: z.array(
    z.object({ data: z.string(), nome: z.string(), fechado: z.boolean(), abreMin: inteiro.nullable(), fechaMin: inteiro.nullable() }),
  ),
  /** `true` enquanto o salão ainda usa só o horário único antigo (sem horário por dia). */
  legado: z.boolean().optional(),
})

export const agendaOnlineSchema = z.object({
  janelaReservaDias: inteiro,
  antecedenciaReservaMin: inteiro,
  limiteCancelamentoLinkMin: inteiro,
  listaEsperaAtiva: z.boolean(),
  listaEsperaPrazoMin: inteiro,
})

export const mensagensSchema = z.object({
  aniversarioAtivo: z.boolean(),
  aniversarioTexto: z.string().nullable(),
})

export const dinheiroSchema = z.object({ trocoInicialCentavos: inteiro })

export type ConfigSalao = z.infer<typeof salaoSchema>
export type ConfigHorarios = z.infer<typeof horariosSchema>
export type ConfigHorarioDia = ConfigHorarios['horarios'][number]
export type ConfigFeriado = ConfigHorarios['feriados'][number]
export type ConfigAgendaOnline = z.infer<typeof agendaOnlineSchema>
export type ConfigMensagens = z.infer<typeof mensagensSchema>
export type ConfigDinheiro = z.infer<typeof dinheiroSchema>

export interface ConfigPorSecao {
  salao: ConfigSalao
  horarios: ConfigHorarios
  'agenda-online': ConfigAgendaOnline
  mensagens: ConfigMensagens
  dinheiro: ConfigDinheiro
}

const SCHEMAS = {
  salao: salaoSchema,
  horarios: horariosSchema,
  'agenda-online': agendaOnlineSchema,
  mensagens: mensagensSchema,
  dinheiro: dinheiroSchema,
} as const

function decodificar<S extends ConfigSecao>(secao: S, valor: unknown): ConfigPorSecao[S] {
  return SCHEMAS[secao].parse(valor) as ConfigPorSecao[S]
}

export function carregarSecao<S extends ConfigSecao>(secao: S, signal?: AbortSignal): Promise<ConfigPorSecao[S]> {
  return requestJson(`/api/configuracoes?secao=${secao}`, (v) => decodificar(secao, v), { signal, cache: 'no-store' })
}

// ---------- escrita ----------

/**
 * Erro de escrita que guarda a mensagem curta que o servidor devolve em faixa inválida (`400 { erro }`).
 * `HttpError` não guarda corpo; aqui só entra o campo `erro` (texto simples, limitado), nunca o corpo inteiro.
 */
export class ConfigApiError extends HttpError {
  constructor(kind: HttpError['kind'], status: number | undefined, readonly detalhe: string | null) {
    super(kind, status)
  }
}

export type ConfigDados = Record<string, unknown>

async function enviarJson<T>(
  caminho: string,
  metodo: 'PUT' | 'POST' | 'DELETE',
  corpo: unknown,
  decodificar: (v: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal,
      cache: 'no-store',
    })
  } catch (erro) {
    if (signal?.aborted || (erro instanceof Error && erro.name === 'AbortError')) throw new HttpError('aborted')
    throw new HttpError('network')
  }

  if (!resposta.ok) {
    const base = httpErrorForStatus(resposta.status)
    let detalhe: string | null = null
    // Só 4xx traz mensagem pensada para a pessoa ("Valor fora da faixa"); 5xx fica com o texto padrão.
    if (resposta.status < 500) {
      try {
        const corpoErro: unknown = await resposta.json()
        const texto = corpoErro && typeof corpoErro === 'object' ? (corpoErro as { erro?: unknown }).erro : null
        if (typeof texto === 'string' && texto.trim()) detalhe = texto.trim().slice(0, 200)
      } catch {
        detalhe = null
      }
    }
    throw new ConfigApiError(base.kind, resposta.status, detalhe)
  }

  let json: unknown
  try {
    json = await resposta.json()
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
  try {
    return decodificar(json)
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

/** `PUT /api/configuracoes` com `{ secao, dados }`. Devolve a seção já salva (o "depois" do histórico). */
export function salvarSecao<S extends ConfigSecao>(
  secao: S,
  dados: ConfigDados,
  signal?: AbortSignal,
): Promise<ConfigPorSecao[S]> {
  return enviarJson('/api/configuracoes', 'PUT', { secao, dados }, (v) => decodificar(secao, v), signal)
}

// ---------- histórico ----------

const historicoSchema = z.array(
  z.object({
    id: z.string(),
    secao: z.string(),
    criadoEm: z.string(),
    autora: z.string().nullable(),
    antes: z.record(z.string(), z.unknown()),
    depois: z.record(z.string(), z.unknown()),
  }),
)
export type ConfigHistoricoItem = z.infer<typeof historicoSchema>[number]

export function carregarHistorico(signal?: AbortSignal): Promise<ConfigHistoricoItem[]> {
  return requestJson('/api/configuracoes/historico', (v) => historicoSchema.parse(v), { signal, cache: 'no-store' })
}

// ---------- pendências ("O que falta") ----------

const pendenciaSchema = z.object({
  code: z.string(),
  action: z.string().optional(),
  entityId: z.string().optional(), entityName: z.string().optional(),
})
const onboardingSchema = z.object({
  completo: z.boolean(),
  profissionais: z.number().int().nonnegative(),
  servicos: z.number().int().nonnegative(),
  reguas: z.number().int().nonnegative(),
  // O contrato atual devolve objetos `{ code, action }`; aceita também texto puro (cliente antigo) sem quebrar.
  pendencias: z
    .array(z.union([pendenciaSchema, z.string().transform((code) => ({ code, action: undefined, entityId: undefined, entityName: undefined }))]))
    .default([]),
})
export type ConfigPendencia = z.infer<typeof onboardingSchema>['pendencias'][number]
export type ConfigProntidao = z.infer<typeof onboardingSchema>

export function carregarProntidao(signal?: AbortSignal): Promise<ConfigProntidao> {
  return requestJson('/api/onboarding/status', (v) => onboardingSchema.parse(v), { signal, cache: 'no-store' })
}

// ---------- escala por profissional (`GET/PUT /api/profissionais/[id]/escala`) ----------

/** Dias da escala. Lista vazia = segue o horário do salão; com itens, dia ausente ou sem hora = não trabalha. */
const escalaSchema = z.object({
  dias: z.array(z.object({ diaSemana: inteiro.min(0).max(6), abreMin: inteiro.nullable(), fechaMin: inteiro.nullable() })),
})
export type ConfigEscala = z.infer<typeof escalaSchema>
export type ConfigEscalaDia = ConfigEscala['dias'][number]

export function carregarEscala(profissionalId: string, signal?: AbortSignal): Promise<ConfigEscala> {
  return requestJson(`/api/profissionais/${encodeURIComponent(profissionalId)}/escala`, (v) => escalaSchema.parse(v), { signal, cache: 'no-store' })
}

export function salvarEscala(profissionalId: string, dias: ConfigEscalaDia[], signal?: AbortSignal): Promise<ConfigEscala> {
  return enviarJson(`/api/profissionais/${encodeURIComponent(profissionalId)}/escala`, 'PUT', { dias }, (v) => escalaSchema.parse(v), signal)
}

// ---------- folgas e férias por data (`/api/configuracoes/ausencias`, FID-02) ----------

const dataCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const ausenciaSchema = z.object({
  id: z.string().min(1),
  profissional: z.object({ id: z.string().min(1), nome: z.string() }),
  tipo: z.enum(['folga', 'ferias']),
  /** Datas civis inclusivas. */
  inicio: dataCivil,
  fim: dataCivil,
  clientesAfetadas: inteiro.nonnegative(),
  avisadas: inteiro.nonnegative(),
})
/** Quem tem horário marcado no período: a gestora avisa por WhatsApp de 1 clique (sem envio automático até M7). */
const afetadoSchema = z.object({
  agendamentoId: z.string().min(1),
  clienteNome: z.string(),
  telefone: z.string().nullable(),
  /** Data/hora civil `YYYY-MM-DDTHH:mm`. */
  dataHora: z.string(),
})
const ausenciaCriadaSchema = ausenciaSchema.extend({ afetados: z.array(afetadoSchema) })

export type ConfigAusencia = z.infer<typeof ausenciaSchema>
export type ConfigAusenciaAfetado = z.infer<typeof afetadoSchema>
export type ConfigAusenciaCriada = z.infer<typeof ausenciaCriadaSchema>
export interface NovaAusencia {
  profissionalId: string
  tipo: ConfigAusencia['tipo']
  inicio: string
  fim: string
}

export function carregarAusencias(desde: string, signal?: AbortSignal): Promise<ConfigAusencia[]> {
  return requestJson(`/api/configuracoes/ausencias?desde=${encodeURIComponent(desde)}`, (v) => z.array(ausenciaSchema).parse(v), {
    signal,
    cache: 'no-store',
  })
}

export function criarAusencia(dados: NovaAusencia, signal?: AbortSignal): Promise<ConfigAusenciaCriada> {
  return enviarJson('/api/configuracoes/ausencias', 'POST', dados, (v) => ausenciaCriadaSchema.parse(v), signal)
}

export function removerAusencia(id: string, signal?: AbortSignal): Promise<{ ok: true }> {
  return enviarJson(`/api/configuracoes/ausencias/${encodeURIComponent(id)}`, 'DELETE', undefined, (v) => z.object({ ok: z.literal(true) }).parse(v), signal)
}

/** Registra que a gestora avisou a cliente; devolve a ausência com `avisadas` atualizado. */
export function avisarAusencia(id: string, agendamentoId: string, signal?: AbortSignal): Promise<ConfigAusencia> {
  return enviarJson(`/api/configuracoes/ausencias/${encodeURIComponent(id)}/avisos`, 'POST', { agendamentoId }, (v) => ausenciaSchema.parse(v), signal)
}

// ---------- equipe e convites ----------

const equipeSchema = z.array(z.object({ id: z.string(), nome: z.string(), tipoVinculo: z.string() }))
export type ConfigProfissional = z.infer<typeof equipeSchema>[number]

export function carregarEquipe(signal?: AbortSignal): Promise<ConfigProfissional[]> {
  return requestJson('/api/profissionais', (v) => equipeSchema.parse(v), { signal, cache: 'no-store' })
}

const conviteSchema = z.object({ ok: z.literal(true), conviteUrl: z.string().min(1), email: z.string() })
/** O corpo também traz `token` (segredo do convite); ele não é lido nem guardado: só o link pronto. */
export interface ConviteCriado {
  conviteUrl: string
  email: string
}

function decodificarConvite(v: unknown): ConviteCriado {
  const c = conviteSchema.parse(v)
  return { conviteUrl: c.conviteUrl, email: c.email }
}

export function convidarProfissional(profissionalId: string, email: string, signal?: AbortSignal) {
  return enviarJson('/api/profissionais/convite', 'POST', { profissionalId, email }, decodificarConvite, signal)
}

const acessosSchema = z.array(z.object({ id: z.string(), nome: z.string(), email: z.string(), papel: z.string(), profissionalId: z.string().nullable() }))
export type ConfigAcesso = z.infer<typeof acessosSchema>[number]

/** Quem da equipe já entra no app. */
export function carregarAcessos(signal?: AbortSignal): Promise<ConfigAcesso[]> {
  return requestJson('/api/profissionais/acessos', (v) => acessosSchema.parse(v), { signal, cache: 'no-store' })
}

export function convidarRecepcionista(email: string, signal?: AbortSignal) {
  return enviarJson('/api/recepcionistas/convite', 'POST', { email }, decodificarConvite, signal)
}
