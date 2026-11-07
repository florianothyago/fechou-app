import { z } from 'zod'
import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'
import { requestJson } from '@/features/shared/http/request-json'

const nonNegativeCount = z.number().int().nonnegative()

const pendenciaSchema = z.object({ code: z.string(), action: z.string().optional(), entityId: z.string().optional(), entityName: z.string().optional() })

const onboardingStatusSchema = z.object({
  completo: z.boolean(),
  profissionais: nonNegativeCount,
  servicos: nonNegativeCount,
  reguas: nonNegativeCount,
  // O backend devolve `{ code, action }`; texto puro (cliente antigo) continua aceito.
  pendencias: z
    .array(z.union([pendenciaSchema, z.string().transform((code) => ({ code, action: undefined, entityId: undefined }))]))
    .default([]),
})

export type OnboardingReadiness = z.infer<typeof onboardingStatusSchema>

export function loadOnboardingReadiness(signal?: AbortSignal): Promise<OnboardingReadiness> {
  return requestJson('/api/onboarding/status', (value) => onboardingStatusSchema.parse(value), { signal, cache: 'no-store' })
}

// ---------- leituras do primeiro acesso (M6.BE-CADASTROS-LEITURA) ----------

const ref = z.object({ id: z.string().min(1), nome: z.string() })

const servicoSchema = z.object({ id: z.string().min(1), nome: z.string(), categoria: z.string().nullable().optional() })
export type ServicoExistente = z.infer<typeof servicoSchema>

export function carregarServicos(signal?: AbortSignal): Promise<ServicoExistente[]> {
  return requestJson('/api/servicos', (v) => z.array(servicoSchema).parse(v), { signal, cache: 'no-store' })
}

const reguaSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  tipoId: z.string().optional().nullable(),
  servicos: z.array(ref).default([]),
})
export type ReguaExistente = z.infer<typeof reguaSchema>

export function carregarReguasDeServico(signal?: AbortSignal): Promise<ReguaExistente[]> {
  return requestJson('/api/reguas', (v) => z.object({ servicos: z.array(reguaSchema) }).parse(v).servicos, { signal, cache: 'no-store' })
}

const profissionalSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  tipoVinculo: z.string(),
  servicoIds: z.array(z.string()).default([]),
  whatsapp: z.string().nullable().optional(),
  acesso: z
    .object({ status: z.enum(['usa_app', 'convite_enviado', 'sem_acesso']), conviteExpiraEm: z.string().nullable() })
    .optional(),
})
export type ProfissionalExistente = z.infer<typeof profissionalSchema>

export function carregarProfissionais(signal?: AbortSignal): Promise<ProfissionalExistente[]> {
  return requestJson('/api/profissionais', (v) => z.array(profissionalSchema).parse(v), { signal, cache: 'no-store' })
}

// ---------- escritas ----------

/** Erro de escrita com a mensagem curta (`{ erro }`) que o servidor devolve em 4xx. */
export class OnboardingApiError extends HttpError {
  constructor(kind: HttpError['kind'], status: number | undefined, readonly detalhe: string | null) {
    super(kind, status)
  }
}

async function enviar<T>(caminho: string, metodo: 'POST' | 'PUT', corpo: unknown, decodificar: (v: unknown) => T): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(corpo),
      cache: 'no-store',
    })
  } catch {
    throw new HttpError('network')
  }
  if (!resposta.ok) {
    const base = httpErrorForStatus(resposta.status)
    let detalhe: string | null = null
    if (resposta.status < 500) {
      try {
        const corpoErro: unknown = await resposta.json()
        const texto = corpoErro && typeof corpoErro === 'object' ? (corpoErro as { erro?: unknown }).erro : null
        if (typeof texto === 'string' && texto.trim()) detalhe = texto.trim().slice(0, 200)
      } catch {
        detalhe = null
      }
    }
    throw new OnboardingApiError(base.kind, resposta.status, detalhe)
  }
  try {
    return decodificar(await resposta.json())
  } catch {
    throw new HttpError('invalid-response', resposta.status)
  }
}

const comId = z.object({ id: z.string().min(1) }).passthrough()

export function criarServico(dados: { nome: string; precoBase: number; duracaoMinutos: number; categoria: string }) {
  return enviar('/api/servicos', 'POST', dados, (v) => comId.parse(v))
}

/** Régua do salão (A salão · B produto · C quem executa, BR-COM-003) compartilhada pelos serviços. */
export function criarReguaPadrao(servicoIds: string[]) {
  return enviar(
    '/api/reguas',
    'POST',
    { tipo: 'servico', nome: 'Padrão', percentualA: 30, percentualB: 20, percentualC: 50, servicoIds },
    (v) => comId.parse(v),
  )
}

/** `servicoIds` substitui todos os vínculos da régua (contrato M6.BE-CADASTROS-LEITURA). */
export function vincularRegua(id: string, servicoIds: string[]) {
  return enviar('/api/reguas', 'PUT', { id, tipo: 'servico', servicoIds }, (v) => comId.parse(v))
}

export function criarProfissional(dados: { nome: string; whatsapp: string | null }) {
  return enviar('/api/profissionais', 'POST', { ...dados, tipoVinculo: 'comissionada' }, (v) => comId.parse(v))
}

export function salvarHabilitacoes(id: string, servicoIds: string[]) {
  return enviar(`/api/profissionais/${encodeURIComponent(id)}/servicos`, 'PUT', { servicoIds }, (v) => z.object({ servicoIds: z.array(z.string()) }).parse(v))
}

/** O corpo também traz `token` (segredo do convite); só o link pronto é lido. */
export function convidarProfissional(profissionalId: string, email: string) {
  return enviar('/api/profissionais/convite', 'POST', { profissionalId, email }, (v) =>
    z.object({ conviteUrl: z.string().min(1) }).parse(v),
  )
}

// ---------- convite (pessoa convidada, sem sessão) ----------

/** O servidor manda `{ nome }`; texto puro continua aceito. */
const convidadoPorSchema = z.union([z.string(), z.object({ nome: z.string() })]).nullable().optional()
const nomeDoConvidante = (v: z.infer<typeof convidadoPorSchema>): string | null => (typeof v === 'string' ? v : (v?.nome ?? null))

const previaSchema = z.union([
  z.object({ role: z.literal('recepcionista'), email: z.string(), salonNome: z.string(), convidadoPor: convidadoPorSchema, redefinicao: z.boolean().optional(), nome: z.string().optional() }),
  z.object({ redefinicao: z.boolean().optional(), email: z.string(), profissionalId: z.string(), profissionalNome: z.string(), salonNome: z.string(), convidadoPor: convidadoPorSchema, whatsapp: z.string().nullable().optional() }),
])

export type PreviaConvite =
  | { papel: 'recepcionista'; email: string; salao: string; nome: string | null; convidadoPor: string | null; redefinicao?: boolean }
  | { papel: 'profissional'; email: string; salao: string; nome: string; convidadoPor: string | null; whatsapp: string | null; redefinicao?: boolean }

export type LeituraConvite =
  | { estado: 'valido'; convite: PreviaConvite }
  | { estado: 'expirado'; salao: { nome: string; whatsapp: string | null; gestoraNome?: string | null } }
  | { estado: 'invalido'; mensagem: string }

const expiradoSchema = z.object({
  codigo: z.literal('CONVITE_EXPIRADO'),
  salao: z.object({
    nome: z.string(),
    whatsapp: z.string().nullable(),
    gestoraNome: z.string().nullable().optional(),
    convidadoPor: z.string().nullable().optional(),
  }),
})

function lerPrevia(v: unknown): PreviaConvite {
  const p = previaSchema.parse(v)
  return 'role' in p
    ? { papel: 'recepcionista', email: p.email, salao: p.salonNome, nome: p.nome ?? null, convidadoPor: nomeDoConvidante(p.convidadoPor), redefinicao: p.redefinicao }
    : { redefinicao: p.redefinicao, papel: 'profissional', email: p.email, salao: p.salonNome, nome: p.profissionalNome, convidadoPor: nomeDoConvidante(p.convidadoPor), whatsapp: p.whatsapp ?? null }
}

/** Erro de rede e 5xx sobem como `HttpError` (tela de erro com "Tentar de novo"); 410 e 4xx viram estado. */
async function respostaDoConvite(resposta: Response): Promise<{ expirado: Extract<LeituraConvite, { estado: 'expirado' }> | null; erro: string | null }> {
  let corpo: unknown = null
  try {
    corpo = await resposta.json()
  } catch {
    corpo = null
  }
  if (resposta.status === 410) {
    const e = expiradoSchema.safeParse(corpo)
    if (e.success) return { expirado: { estado: 'expirado', salao: e.data.salao }, erro: null }
  }
  const texto = corpo && typeof corpo === 'object' ? (corpo as { erro?: unknown }).erro : null
  return { expirado: null, erro: typeof texto === 'string' && texto.trim() ? texto.trim().slice(0, 200) : null }
}

export async function lerConvite(token: string, signal?: AbortSignal): Promise<LeituraConvite> {
  if (!token) return { estado: 'invalido', mensagem: 'Este link de convite está incompleto.' }
  let resposta: Response
  try {
    resposta = await fetch(`/api/auth/aceitar-convite?token=${encodeURIComponent(token)}`, { signal, cache: 'no-store' })
  } catch {
    throw new HttpError(signal?.aborted ? 'aborted' : 'network')
  }
  if (resposta.ok) {
    try {
      return { estado: 'valido', convite: lerPrevia(await resposta.json()) }
    } catch {
      throw new HttpError('invalid-response', resposta.status)
    }
  }
  if (resposta.status >= 500) throw httpErrorForStatus(resposta.status)
  const { expirado, erro } = await respostaDoConvite(resposta)
  return expirado ?? { estado: 'invalido', mensagem: erro ?? 'Este link de convite não funciona.' }
}

export type AceiteConvite = { estado: 'ok'; destino: string } | Exclude<LeituraConvite, { estado: 'valido' }>

export async function aceitarConvite(dados: { token: string; senha: string; nome?: string }): Promise<AceiteConvite> {
  let resposta: Response
  try {
    resposta = await fetch('/api/auth/aceitar-convite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(dados),
      cache: 'no-store',
    })
  } catch {
    throw new HttpError('network')
  }
  if (resposta.ok) {
    let destino = '/profissional'
    try {
      const corpo = (await resposta.json()) as { redirect?: unknown }
      if (typeof corpo.redirect === 'string' && corpo.redirect.startsWith('/')) destino = corpo.redirect
    } catch {
      // Sessão já criada pelo cabeçalho; sem corpo legível, segue para o portal da profissional.
    }
    return { estado: 'ok', destino }
  }
  if (resposta.status >= 500) throw httpErrorForStatus(resposta.status)
  const { expirado, erro } = await respostaDoConvite(resposta)
  return expirado ?? { estado: 'invalido', mensagem: erro ?? 'Não foi possível criar a senha.' }
}

/** Link pessoal da profissional recém-entrada (`GET /api/profissional/me`, M4.BE-GANHOS-LAB). */
export function carregarLinkPessoal(signal?: AbortSignal): Promise<string | null> {
  return requestJson(
    '/api/profissional/me',
    (v) => z.object({ linkPessoal: z.string().min(1).optional().nullable() }).passthrough().parse(v).linkPessoal ?? null,
    { signal, cache: 'no-store' },
  )
}

const agendaProfissionalItemSchema = z.object({
  horario: z.string(),
  status: z.string().optional(),
})

const agendaProfissionalRespostaSchema = z.object({
  agendamentos: z.array(agendaProfissionalItemSchema).default([]),
})

export type ResumoAgendaHoje = {
  total: number
  primeiroHorario: string | null
}

/** Resumo da agenda do dia da profissional (`GET /api/profissional/agenda`). */
export function carregarAgendaProfissionalHoje(signal?: AbortSignal): Promise<ResumoAgendaHoje> {
  return requestJson(
    '/api/profissional/agenda',
    (v) => {
      const parsed = agendaProfissionalRespostaSchema.passthrough().parse(v)
      const validos = parsed.agendamentos.filter((a) => a.status !== 'cancelado')
      return {
        total: validos.length,
        primeiroHorario: validos[0]?.horario ?? null,
      }
    },
    { signal, cache: 'no-store' },
  )
}
