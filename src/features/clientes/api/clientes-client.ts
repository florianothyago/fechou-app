import { z } from 'zod'

import { lerTodasAsPaginas } from '@/features/shared/http/ler-todas-as-paginas'
import { requestJson } from '@/features/shared/http/request-json'

/** Situação de retorno calculada no servidor (BR-CRM-001/002): `novo` = ainda sem visita concluída. */
export type RitmoCliente = 'em_dia' | 'perto' | 'passou' | 'novo'

/** Linha de `GET /api/clientes` (M6.BE-CLIENTES). `totalGasto` só chega para a gestora. */
export const clienteLinhaSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  telefone: z.string().catch(''),
  ultimaVisita: z.string().nullable(),
  ultimoServico: z.string().nullable().optional(),
  ultimoProfissional: z.string().nullable().optional(),
  visitas: z.number().int().nonnegative(),
  ritmo: z.enum(['em_dia', 'perto', 'passou', 'novo']),
  cicloDias: z.number().int().positive(),
  faltasRecentes: z.number().int().nonnegative(),
  aniversario: z.object({ dia: z.number().int(), mes: z.number().int() }).nullable(),
  totalGasto: z.number().nonnegative().optional(),
})

export const listaClientesSchema = z.object({
  itens: z.array(clienteLinhaSchema),
  nextCursor: z.string().nullable(),
})

export type ClienteLinha = z.infer<typeof clienteLinhaSchema>
export type ListaClientes = z.infer<typeof listaClientesSchema>

const ref = z.object({ id: z.string().min(1), nome: z.string() })

const cuidadoSchema = z.object({
  id: z.string().min(1),
  tipo: z.string(),
  texto: z.string(),
  consentimentoEm: z.string(),
  consentimentoOrigem: z.string(),
})

const anotacaoSchema = z.object({
  id: z.string().min(1),
  texto: z.string(),
  autor: ref,
  criadoEm: z.string(),
})

const visitaSchema = z.object({
  agendamentoId: z.string().min(1),
  /** Hora civil do salão, `AAAA-MM-DDTHH:MM`. */
  data: z.string(),
  servico: ref,
  profissional: ref,
  status: z.string(),
  valor: z.number().optional(),
})

/** `GET /api/clientes/{id}`: linha + perfil, cuidados com aceite, anotações técnicas, histórico e próximo horário. */
export const fichaClienteSchema = clienteLinhaSchema.extend({
  email: z.string().nullable(),
  origem: z.string().nullable(),
  optOutComunicacao: z.boolean(),
  cuidados: z.array(cuidadoSchema),
  anotacoes: z.array(anotacaoSchema),
  historico: z.array(visitaSchema),
  proximo: z.object({ agendamentoId: z.string().min(1), data: z.string(), servico: ref, profissional: ref }).nullable(),
})

export type FichaCliente = z.infer<typeof fichaClienteSchema>
export type CuidadoCliente = z.infer<typeof cuidadoSchema>
export type VisitaCliente = z.infer<typeof visitaSchema>

/** `GET /api/crm/historico?clienteId=` (só gestora): mensagens da cliente, mais antigas primeiro. */
const mensagemSchema = z.object({
  id: z.string().min(1),
  tipo: z.string(),
  canal: z.string(),
  status: z.string(),
  motivoStatus: z.string().nullable(),
  enviadoEm: z.string().nullable(),
  criadoEm: z.string(),
})
export type MensagemDaCliente = z.infer<typeof mensagemSchema>

export type TipoCuidado = 'alergia' | 'gestacao' | 'quimica' | 'sensibilidade' | 'livre'

/** Campos aceitos por `PUT /api/clientes/{id}` (o servidor recusa qualquer outro). */
export interface PerfilCliente {
  nome?: string
  telefone?: string
  email?: string | null
  aniversario?: { dia: number; mes: number } | null
  optOutComunicacao?: boolean
}

export type SalvarClienteInput = {
  id?: string
  nome: string
  telefone?: string
  email?: string | null
  aniversario?: { dia: number; mes: number } | null
  optOutComunicacao?: boolean
}

export type AdicionarCuidadoInput = {
  tipo: TipoCuidado
  texto: string
  consentimento: { origem: 'balcao' | 'link' }
}

const ok = (v: unknown) => z.object({ ok: z.literal(true) }).parse(v)
const comId = (v: unknown) => z.object({ id: z.string().min(1) }).passthrough().parse(v)
const json = (method: string, body: unknown, extra: HeadersInit = {}): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json', ...extra },
  body: JSON.stringify(body),
})

export function carregarClientes(filtro: { q?: string; cursor?: string | null }, signal?: AbortSignal): Promise<ListaClientes> {
  const params = new URLSearchParams()
  if (filtro.q) params.set('q', filtro.q)
  if (filtro.cursor) params.set('cursor', filtro.cursor)
  const qs = params.toString()
  return requestJson(`/api/clientes${qs ? `?${qs}` : ''}`, (v) => listaClientesSchema.parse(v), { signal, cache: 'no-store' })
}

export function buscarClientes(params?: { q?: string; ritmo?: string; cursor?: string | null }, signal?: AbortSignal): Promise<ListaClientes> {
  const query = new URLSearchParams()
  if (params?.q) query.set('q', params.q)
  if (params?.ritmo) query.set('ritmo', params.ritmo)
  if (params?.cursor) query.set('cursor', params.cursor)
  const qs = query.toString()
  return requestJson(`/api/clientes${qs ? `?${qs}` : ''}`, (v) => listaClientesSchema.parse(v), { signal, cache: 'no-store' })
}

/** Todas as clientes do salão: o servidor entrega 50 por página. */
export async function buscarTodosOsClientes(params?: { q?: string; ritmo?: string }, signal?: AbortSignal): Promise<ListaClientes> {
  const itens = await lerTodasAsPaginas((cursor) => buscarClientes({ ...params, cursor }, signal), signal)
  return { itens, nextCursor: null }
}

export function carregarFicha(id: string, signal?: AbortSignal): Promise<FichaCliente> {
  return requestJson(`/api/clientes/${encodeURIComponent(id)}`, (v) => fichaClienteSchema.parse(v), { signal, cache: 'no-store' })
}

export function buscarFichaCliente(id: string, signal?: AbortSignal): Promise<FichaCliente> {
  return carregarFicha(id, signal)
}

export function carregarMensagensDaCliente(id: string, signal?: AbortSignal): Promise<MensagemDaCliente[]> {
  return requestJson(
    `/api/crm/historico?clienteId=${encodeURIComponent(id)}`,
    (v) => z.object({ itens: z.array(mensagemSchema) }).parse(v).itens,
    { signal, cache: 'no-store' },
  )
}

/** Nova cliente (só gestora no servidor): nome e WhatsApp; o resto ela completa depois. */
export function criarCliente(dados: { nome: string; telefone: string }) {
  return requestJson('/api/clientes', comId, json('POST', { nome: dados.nome.trim(), telefone: dados.telefone }))
}

export function salvarCliente(input: SalvarClienteInput, signal?: AbortSignal): Promise<{ id?: string; ok?: boolean }> {
  if (input.id) {
    const { id, ...perfil } = input
    return atualizarPerfil(id, perfil)
  }
  return criarCliente({ nome: input.nome, telefone: input.telefone ?? '' })
}

export function atualizarPerfil(id: string, perfil: PerfilCliente) {
  return requestJson(`/api/clientes/${encodeURIComponent(id)}`, ok, json('PUT', perfil))
}

/** Cuidado é dado de saúde: o servidor recusa sem `consentimento` (BR-CLI-007). */
export function adicionarCuidado(id: string, dados: { tipo: TipoCuidado; texto: string; origem: 'balcao' | 'link' }) {
  return requestJson(
    `/api/clientes/${encodeURIComponent(id)}/cuidados`,
    comId,
    json('POST', { tipo: dados.tipo, texto: dados.texto.trim(), consentimento: { origem: dados.origem } }),
  )
}

export function adicionarCuidadoCliente(id: string, dados: AdicionarCuidadoInput) {
  return adicionarCuidado(id, { tipo: dados.tipo, texto: dados.texto, origem: dados.consentimento.origem })
}

/** Retirar o aceite apaga todos os cuidados ativos da cliente. */
export function removerCuidados(id: string) {
  return requestJson(`/api/clientes/${encodeURIComponent(id)}/cuidados`, ok, { method: 'DELETE' })
}

export function removerCuidadosCliente(id: string) {
  return removerCuidados(id)
}

/** Prepara a mensagem direta (registro local + link wa.me). A chave evita duplicar se o clique se repetir. */
export function prepararMensagemDireta(clienteId: string, texto: string, chave: string) {
  return requestJson(
    '/api/crm/mensagens/direta',
    (v) => z.object({ id: z.string().min(1), whatsappUrl: z.string().min(1) }).parse(v),
    json('POST', { clienteId, texto }, { 'Idempotency-Key': chave }),
  )
}

/** Registra `ABERTA_WHATSAPP` (sem afirmar envio). O servidor revalida e pode devolver `BLOQUEADO_REGRA`. */
export function marcarAberta(mensagemId: string) {
  return requestJson(
    `/api/crm/mensagens/${encodeURIComponent(mensagemId)}/aberta`,
    (v) => z.object({ status: z.string(), motivoBloqueio: z.string().optional() }).parse(v),
    { method: 'POST' },
  )
}

export const origensSchema = z.object({
  mes: z.string(),
  total: z.number().int().nonnegative(),
  origens: z.array(z.object({ origem: z.string(), quantidade: z.number().int().nonnegative() })),
})
export type OrigensClientes = z.infer<typeof origensSchema>

export function buscarOrigens(signal?: AbortSignal): Promise<OrigensClientes> {
  return requestJson('/api/clientes/origens', (v) => origensSchema.parse(v), { signal, cache: 'no-store' })
}

const reativacaoClienteSchema = z.object({
  id: z.string().min(1),
  nome: z.string(),
  telefone: z.string().default(''),
  diasSemVir: z.number().nullable(),
  cicloEsperadoDias: z.number().optional(),
})
export const reativacaoSchema = z.object({ clientes: z.array(reativacaoClienteSchema) })
export type ReativacaoClientes = z.infer<typeof reativacaoSchema>

export function buscarReativacao(signal?: AbortSignal): Promise<ReativacaoClientes> {
  return requestJson('/api/clientes/reativacao', (v) => reativacaoSchema.parse(v), { signal, cache: 'no-store' })
}
