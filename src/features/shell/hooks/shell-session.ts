'use client'

import { useQuery } from '@tanstack/react-query'

import type { Role } from '@/lib/authz'
import { requestJson } from '@/features/shared/http/request-json'

/** O que a moldura usa de `GET /api/auth/me`. O servidor já entrega o papel; a moldura não decide nada. */
export interface ShellMe {
  id: string
  salonId: string
  nome: string
  email?: string
  papel: Role
  salaoNome: string
  /** Slug do link público (`/{slug}/agendar`); vazio quando o servidor não manda. */
  salaoSlug?: string
}

const PAPEIS: readonly Role[] = ['gestor', 'profissional', 'recepcionista']

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor : null
}

/**
 * Decodifica o DTO de `/api/auth/me` (`MeResult`). Papel desconhecido é erro, não "gestor":
 * na dúvida a moldura não mostra navegação nenhuma.
 * (O decodificador de `shared/session` ainda só conhece gestor e profissional e fica fora deste pacote.)
 */
export function decodificarMe(entrada: unknown): ShellMe {
  if (!entrada || typeof entrada !== 'object') throw new Error('Sessão inválida')
  const v = entrada as Record<string, unknown>
  const id = texto(v.id)
  const salonId = texto(v.salonId)
  const nome = texto(v.nome)
  const email = texto(v.email)
  const papel = PAPEIS.find((p) => p === v.papel)
  if (!id || !salonId || !nome || !email || !papel) throw new Error('Sessão inválida')
  const salao = v.salao && typeof v.salao === 'object' ? (v.salao as Record<string, unknown>) : null
  return { id, salonId, nome, email, papel, salaoNome: texto(salao?.nome) ?? '', salaoSlug: texto(salao?.slug) ?? '' }
}

/** Chave própria: o `salonId` ainda não é conhecido, então ela não cabe na fábrica `qk` (que começa pelo salão). */
export const CHAVE_SESSAO_DA_MOLDURA = ['moldura', 'sessao'] as const

export function useShellMe() {
  return useQuery({
    queryKey: CHAVE_SESSAO_DA_MOLDURA,
    queryFn: ({ signal }) => requestJson('/api/auth/me', decodificarMe, { signal, cache: 'no-store' }),
    // A sessão não pode sobreviver à moldura: sair e entrar com outra conta na mesma aba nunca mostra o papel anterior.
    staleTime: 60_000,
    gcTime: 0,
  })
}
