import { z } from 'zod'

import { HttpError, httpErrorForStatus } from '@/features/shared/http/http-error'
import { requestJson } from '@/features/shared/http/request-json'

// Contratos de API-CONTRACTS § "M3 — vitrine, reserva pública, minha reserva, lista de espera".

const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const civilDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/).transform((v) => v.slice(0, 16))
const reais = z.number().finite().nonnegative()
const ref = z.object({
  id: z.string().min(1),
  nome: z.string(),
  especialidade: z.string().optional().nullable(),
  proximoHorario: civilDateTime.optional().nullable(),
})

const adicionalSchema = z.object({ id: z.string().min(1), nome: z.string(), preco: reais, duracaoMin: z.number().int().nonnegative() })

const servicoSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  categoria: z.string(),
  preco: reais,
  duracaoMin: z.number().int().positive(),
  descricao: z.string().nullable(),
  fotos: z.array(z.string()).default([]),
  maisPedido: z.boolean().default(false),
  proximoHorario: civilDateTime.nullable(),
  adicionais: z.array(adicionalSchema).default([]),
  profissionais: z.array(ref).default([]),
})

const vitrineSchema = z.object({
  salao: z.object({
    nome: z.string(),
    slug: z.string(),
    endereco: z.string().nullable(),
    comoChegar: z.string().nullable(),
    comodidades: z.array(z.string()).default([]),
    abertoHoje: z.object({ abre: z.string(), fecha: z.string() }).nullable(),
    timeZone: z.string().nullable(),
    whatsapp: z.string().nullable().optional(),
  }),
  hojeAindaTem: z.array(civilDateTime).default([]),
  categorias: z.array(ref),
  servicos: z.array(servicoSchema),
})

export type Vitrine = z.infer<typeof vitrineSchema>
export type ServicoVitrine = Vitrine['servicos'][number]
export type AdicionalVitrine = ServicoVitrine['adicionais'][number]

const nivelSchema = z.enum(['livre', 'pouco', 'lotado', 'fechado'])
export type NivelDoDia = z.infer<typeof nivelSchema>

const mesSchema = z.object({
  mes: z.string(),
  ultimoDiaAberto: civilDate.optional(),
  dias: z.array(z.object({ data: civilDate, nivel: nivelSchema, listaEspera: z.boolean().default(false) })),
})
export type DisponibilidadeMes = z.infer<typeof mesSchema>

const diaSchema = z.object({
  data: civilDate,
  horarios: z.array(z.object({ inicio: civilDateTime, profissionalId: z.string().min(1) })),
  proximoLivre: civilDateTime.nullable(),
})
export type DisponibilidadeDia = z.infer<typeof diaSchema>

export function carregarVitrine(slug: string, signal?: AbortSignal): Promise<Vitrine> {
  return requestJson(`/api/vitrine/${encodeURIComponent(slug)}`, (v) => vitrineSchema.parse(v), { signal })
}

export interface ConsultaDisponibilidade {
  slug: string
  servicoId: string
  adicionais: readonly string[]
  /** `null` = sem preferência (todas as profissionais habilitadas). */
  profissionalId: string | null
}

function parametros(c: ConsultaDisponibilidade, extra: Record<string, string>): string {
  const q = new URLSearchParams({ slug: c.slug, servicoId: c.servicoId })
  if (c.adicionais.length) q.set('adicionais', c.adicionais.join(','))
  if (c.profissionalId) q.set('profissionalId', c.profissionalId)
  for (const [k, v] of Object.entries(extra)) q.set(k, v)
  return q.toString()
}

export function carregarMes(c: ConsultaDisponibilidade, mes: string, signal?: AbortSignal): Promise<DisponibilidadeMes> {
  return requestJson(`/api/agenda/disponibilidade?${parametros(c, { mes })}`, (v) => mesSchema.parse(v), { signal, cache: 'no-store' })
}

export function carregarDia(c: ConsultaDisponibilidade, data: string, signal?: AbortSignal): Promise<DisponibilidadeDia> {
  return requestJson(`/api/agenda/disponibilidade?${parametros(c, { data })}`, (v) => diaSchema.parse(v), { signal, cache: 'no-store' })
}

/** Erro de escrita com o `code` do servidor (ex.: horário tomado), sem guardar o corpo inteiro. */
export class ErroDaReserva extends Error {
  constructor(
    readonly http: HttpError,
    readonly code: string | null,
    readonly contatoSalao: string | null = null,
  ) {
    super(http.message)
  }
}

export async function escrever<T>(caminho: string, init: RequestInit, decode: (v: unknown) => T): Promise<T> {
  let res: Response
  try {
    res = await fetch(caminho, { ...init, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init.headers } })
  } catch {
    throw new ErroDaReserva(new HttpError('network'), null)
  }
  if (!res.ok) {
    let code: string | null = null
    let contato: string | null = null
    try {
      const corpo = (await res.json()) as { code?: unknown; contatoSalao?: unknown }
      code = typeof corpo.code === 'string' ? corpo.code : null
      contato = typeof corpo.contatoSalao === 'string' && corpo.contatoSalao ? corpo.contatoSalao : null
    } catch {
      code = null
    }
    throw new ErroDaReserva(httpErrorForStatus(res.status), code, contato)
  }
  try {
    return decode(await res.json())
  } catch {
    throw new ErroDaReserva(new HttpError('invalid-response', res.status), null)
  }
}

export type Origem = 'instagram' | 'indicacao' | 'google' | 'passou_na_frente' | 'outro'

export interface NovaReserva {
  profissionalId: string
  servicoId: string
  adicionais: readonly string[]
  inicio: string
  clienteNome: string
  clienteTelefone: string
  origem: Origem | null
  /** Link pessoal do "Marcar de novo": comprova a cliente no servidor (BR-CLI-010). */
  grantCliente?: string | null
}

const reciboSchema = z.object({
  id: z.string().min(1),
  profissional: z.string(),
  servico: z.string(),
  preco: reais,
  duracaoTotal: z.number().int().positive(),
  /** Só vem para cliente criada nesta reserva; autoriza salvar o perfil sem código. */
  grantPerfil: z.string().min(1).optional(),
  reserva: z.object({ id: z.string(), dataHoraCivil: civilDateTime, comoChegar: z.string().nullable(), linkMinhaReserva: z.string() }),
})
export type ReciboReserva = z.infer<typeof reciboSchema>

export function criarReserva(slug: string, r: NovaReserva, chave: string): Promise<ReciboReserva> {
  return escrever(
    `/api/agendar/${encodeURIComponent(slug)}`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Idempotency-Key': chave },
      body: JSON.stringify({
        profissionalId: r.profissionalId,
        servicoId: r.servicoId,
        dataHora: `${r.inicio}:00`,
        clienteNome: r.clienteNome.trim(),
        clienteTelefone: r.clienteTelefone.trim(),
        upsellIds: r.adicionais.length ? r.adicionais : undefined,
        origem: r.origem ?? undefined,
        grantCliente: r.grantCliente ?? undefined,
      }),
    },
    (v) => reciboSchema.parse(v),
  )
}

export type Periodo = 'qualquer' | 'manha' | 'tarde'

export interface EntradaEspera {
  servicoId: string
  profissionalId: string | null
  clienteNome: string
  clienteTelefone: string
  data: string
  periodo: Periodo
}

export function entrarNaEspera(slug: string, e: EntradaEspera, chave: string): Promise<{ posicao: number }> {
  return escrever(
    `/api/agendar/${encodeURIComponent(slug)}`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Idempotency-Key': chave },
      body: JSON.stringify({
        servicoId: e.servicoId,
        profissionalId: e.profissionalId ?? undefined,
        clienteNome: e.clienteNome.trim(),
        clienteTelefone: e.clienteTelefone.trim(),
        listaEspera: { data: e.data, periodo: e.periodo },
      }),
    },
    (v) => z.object({ listaEspera: z.object({ posicao: z.number().int() }) }).parse(v).listaEspera,
  )
}

export function pedirCodigo(slug: string, telefone: string): Promise<{ enviado: true }> {
  return escrever(`/api/agendar/${encodeURIComponent(slug)}/verificacao`, { method: 'POST', body: JSON.stringify({ telefone }) }, (v) =>
    z.object({ enviado: z.literal(true) }).parse(v),
  )
}

export function confirmarCodigo(slug: string, telefone: string, codigo: string): Promise<{ grant: string }> {
  return escrever(`/api/agendar/${encodeURIComponent(slug)}/verificacao`, { method: 'PUT', body: JSON.stringify({ telefone, codigo }) }, (v) =>
    z.object({ grant: z.string().min(1) }).parse(v),
  )
}

export type TipoCuidado = 'alergia' | 'gestacao' | 'quimica' | 'sensibilidade' | 'livre'

export interface PerfilPublico {
  aniversario: { dia: number; mes: number } | null
  email: string | null
  cuidados: Array<{ tipo: TipoCuidado; texto: string }>
}

export function salvarPerfil(slug: string, grant: string, p: PerfilPublico): Promise<{ ok: true }> {
  const corpo: Record<string, unknown> = {}
  if (p.aniversario) corpo.aniversario = p.aniversario
  if (p.email) corpo.email = p.email
  if (p.cuidados.length) Object.assign(corpo, { cuidados: p.cuidados, consentimentoCuidados: true })
  return escrever(
    `/api/agendar/${encodeURIComponent(slug)}/perfil`,
    { method: 'PUT', headers: { Authorization: `Bearer ${grant}` }, body: JSON.stringify(corpo) },
    (v) => z.object({ ok: z.literal(true) }).parse(v),
  )
}
