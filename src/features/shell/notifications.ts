'use client'

import { useQuery } from '@tanstack/react-query'

import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { useLiveEvents } from '@/features/shared/live'
import type { ReadState } from '@/features/shared/feedback/read-state'

/**
 * Notificação para a lista do sino. `GET /api/notificacoes` é do M4 e ainda não existe; o formato abaixo é
 * o mínimo que a lista mostra (título, linha de apoio, hora, ícone por `tipo`). Campos extras são ignorados.
 */
export interface Notificacao {
  id: string
  tipo: string
  titulo: string
  descricao: string
  /** ISO 8601, ou `null` quando o servidor não informou. */
  ocorridoEm: string | null
  lida: boolean
}

export interface NotificacoesResposta {
  itens: readonly Notificacao[]
  /** `false` = a rota ainda não existe (404): vale "ainda sem notificações" e o sino para de consultar com frequência. */
  disponivel: boolean
}

export const SEM_NOTIFICACOES: NotificacoesResposta = { itens: [], disponivel: false }

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor : null
}

function decodificarItem(entrada: unknown, indice: number): Notificacao {
  if (!entrada || typeof entrada !== 'object') throw new Error('Notificação inválida')
  const v = entrada as Record<string, unknown>
  const titulo = texto(v.titulo)
  if (!titulo) throw new Error('Notificação sem título')
  const ocorridoEm = texto(v.ocorridoEm)
  return {
    id: texto(v.id) ?? `n-${indice}`,
    tipo: texto(v.tipo) ?? 'geral',
    titulo,
    descricao: texto(v.descricao) ?? '',
    ocorridoEm: ocorridoEm && !Number.isNaN(new Date(ocorridoEm).getTime()) ? ocorridoEm : null,
    lida: v.lida === true,
  }
}

/** Aceita `[...]` ou `{ itens: [...] }`. Formato fora disso vira erro (nunca lista vazia). */
export function decodificarNotificacoes(entrada: unknown): NotificacoesResposta {
  const lista = Array.isArray(entrada)
    ? entrada
    : entrada && typeof entrada === 'object' && Array.isArray((entrada as { itens?: unknown }).itens)
      ? (entrada as { itens: unknown[] }).itens
      : null
  if (!lista) throw new Error('Lista de notificações inválida')
  return { itens: lista.map(decodificarItem), disponivel: true }
}

export async function buscarNotificacoes(signal?: AbortSignal): Promise<NotificacoesResposta> {
  try {
    return await requestJson('/api/notificacoes', decodificarNotificacoes, { signal, cache: 'no-store' })
  } catch (erro) {
    // A rota é do M4: 404 hoje significa "ainda sem notificações", não falha.
    if (erro instanceof HttpError && erro.kind === 'not-found') return SEM_NOTIFICACOES
    throw erro
  }
}

const STALE_MS = 30_000
const STALE_SEM_ROTA_MS = 5 * 60_000

export interface NotificacoesVisao {
  estado: ReadState<NotificacoesResposta>
  naoLidas: number
  refazer: () => void
}

/** Consulta do sino. Fica "ao vivo" (evento `notificacao.nova` invalida; sem canal, refaz a cada 30 s), exceto enquanto a rota não existe. */
export function useNotificacoes(salaoId: string): NotificacoesVisao {
  const { refetchInterval } = useLiveEvents()
  const consulta = useQuery({
    queryKey: qk.notificacoes.lista(salaoId),
    queryFn: ({ signal }) => buscarNotificacoes(signal),
    meta: { live: true },
    staleTime: (q) => (q.state.data?.disponivel === false ? STALE_SEM_ROTA_MS : STALE_MS),
    refetchInterval: (q) => (q.state.data?.disponivel === false ? false : refetchInterval),
    // Lista é por usuário e a chave é por salão: some do cache quando a moldura sai da tela.
    gcTime: 0,
  })
  const estado = toReadState(consulta)
  const naoLidas = consulta.data ? consulta.data.itens.filter((n) => !n.lida).length : 0
  return { estado, naoLidas, refazer: () => void consulta.refetch() }
}

/** "há 5 min", "há 2 h", "ontem" ou a data curta. */
export function formatarHa(iso: string | null, agora: number = Date.now()): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const min = Math.max(0, Math.round((agora - t) / 60_000))
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h} h`
  if (h < 48) return 'ontem'
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(t))
}
