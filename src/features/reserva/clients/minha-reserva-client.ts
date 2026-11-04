import { z } from 'zod'

import { escrever } from './reserva-client'

// Contratos de API-CONTRACTS § "M3 — vitrine, reserva pública, minha reserva, lista de espera" (link da reserva e
// "marcar de novo"). Toda leitura do link é `POST` com `Authorization: Bearer <token do link>`, sem cache.

const civilDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/).transform((v) => v.slice(0, 16))
const ref = z.object({ id: z.string().min(1), nome: z.string() })

const resumoSchema = z.object({
  id: z.string().min(1),
  status: z.string(),
  dataHoraCivil: civilDateTime,
  duracaoMinutos: z.number().int().positive(),
  profissional: ref,
  servico: ref,
  podeAlterarAte: z.string(),
  endereco: z.string().nullable(),
  comoChegar: z.string().nullable(),
  valorEstimado: z.number().finite().nonnegative(),
  salao: z.object({ whatsapp: z.string().nullable() }).optional(),
  contatoSalao: z.string().optional().nullable(),
  adicionais: z.array(ref).default([]),
  /** Decisão de Thyago (2026-11-03): "Sua reserva" mostra só o primeiro nome. */
  clientePrimeiroNome: z.string().nullable().optional(),
})
export type ResumoReserva = z.infer<typeof resumoSchema>

/** Token do link e id da reserva que ele autoriza. */
export interface LinkDaReserva {
  id: string
  token: string
}

/**
 * O link da confirmação é `/{slug}/reagendar/{token}`; o link antigo é `/{slug}/reagendar/{id}?token=`. O id da
 * reserva vem do próprio token só para montar o endereço da API: quem confere assinatura, validade e dona é o servidor.
 */
export function lerLinkDaReserva(segmento: string, tokenDaQuery: string | null): LinkDaReserva | null {
  if (tokenDaQuery) return segmento ? { id: segmento, token: tokenDaQuery } : null
  const partes = segmento.split('.')
  if (partes.length !== 3) return null
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='))) as { bookingId?: unknown }
    return typeof payload.bookingId === 'string' && payload.bookingId ? { id: payload.bookingId, token: segmento } : null
  } catch {
    return null
  }
}

const doLink = (l: LinkDaReserva, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${l.token}`, ...extra })

export function carregarResumo(l: LinkDaReserva): Promise<ResumoReserva> {
  return escrever(`/api/agenda/${encodeURIComponent(l.id)}/resumo-publico`, { method: 'POST', cache: 'no-store', headers: doLink(l) }, (v) => resumoSchema.parse(v))
}

const ofertasSchema = z.object({ ofertas: z.array(z.object({ inicio: civilDateTime, profissional: ref })).max(3) })
export type OfertaHorario = z.infer<typeof ofertasSchema>['ofertas'][number]

export function carregarOfertas(l: LinkDaReserva): Promise<OfertaHorario[]> {
  return escrever(`/api/agenda/${encodeURIComponent(l.id)}/ofertas-cancelamento`, { method: 'POST', cache: 'no-store', headers: doLink(l) }, (v) => ofertasSchema.parse(v).ofertas)
}

/** Cancelar pelo link; menos de 24 h antes o servidor recusa com `409 FORA_DO_PRAZO_LINK`. */
export function cancelarPeloLink(l: LinkDaReserva, motivo: string | null, chave: string): Promise<{ status: string }> {
  return escrever(
    `/api/agenda/${encodeURIComponent(l.id)}/cancelar-link`,
    { method: 'POST', headers: doLink(l, { 'Idempotency-Key': chave }), body: JSON.stringify(motivo ? { motivo } : {}) },
    (v) => z.object({ status: z.string() }).parse(v),
  )
}

/** Remarcar pelo link (mesma profissional); o token vai no corpo, como no contrato da rota pública. */
export function remarcarPeloLink(l: LinkDaReserva, inicio: string, chave: string): Promise<{ ok: boolean }> {
  return escrever(
    '/api/agenda/reagendar-publico',
    { method: 'PUT', headers: { 'Idempotency-Key': chave }, body: JSON.stringify({ accessToken: l.token, agendamentoId: l.id, novaDataHora: `${inicio}:00` }) },
    (v) => z.object({ ok: z.boolean() }).parse(v),
  )
}

const deNovoSchema = z.object({
  salaoSlug: z.string(),
  servicoId: z.string().min(1),
  adicionais: z.array(z.string()).default([]),
  profissionalId: z.string().nullable(),
  cliente: z.object({ nome: z.string() }),
  grant: z.string().min(1),
})
export type MarcarDeNovo = z.infer<typeof deNovoSchema>

/** Link pessoal do agradecimento (`BR-CLI-010`); expirado ou alheio volta `410 LINK_EXPIRADO`. */
export function resolverMarcarDeNovo(token: string): Promise<MarcarDeNovo> {
  return escrever(`/api/marcar-de-novo/${encodeURIComponent(token)}`, { method: 'GET', cache: 'no-store' }, (v) => deNovoSchema.parse(v))
}
