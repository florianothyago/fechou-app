'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { useLiveEvents } from '@/features/shared/live'
import type { ReadState } from '@/features/shared/feedback/read-state'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { useShellMe } from './shell-session'

/**
 * Notificação para a lista do sino, vinda de `GET /api/notificacoes` (API-CONTRACTS § M4: `texto`, `criadaEm`,
 * `lidaEm`). O decodificador também aceita os nomes provisórios (`descricao`, `ocorridoEm`, `lida`). Campos extras são ignorados.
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
  /** Contagem do servidor (todas as não lidas, não só a página). `null` = servidor não informou: conta na página. */
  naoLidas: number | null
  /** `false` = a rota ainda não existe (404): vale "ainda sem notificações" e o sino para de consultar com frequência. */
  disponivel: boolean
}

export const SEM_NOTIFICACOES: NotificacoesResposta = { itens: [], naoLidas: 0, disponivel: false }

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor : null
}

function decodificarItem(entrada: unknown, indice: number): Notificacao {
  if (!entrada || typeof entrada !== 'object') throw new Error('Notificação inválida')
  const v = entrada as Record<string, unknown>
  const titulo = texto(v.titulo)
  if (!titulo) throw new Error('Notificação sem título')
  const ocorridoEm = texto(v.criadaEm) ?? texto(v.ocorridoEm)
  return {
    id: texto(v.id) ?? `n-${indice}`,
    tipo: texto(v.tipo) ?? 'geral',
    titulo,
    descricao: texto(v.texto) ?? texto(v.descricao) ?? '',
    ocorridoEm: ocorridoEm && !Number.isNaN(new Date(ocorridoEm).getTime()) ? ocorridoEm : null,
    lida: v.lida === true || texto(v.lidaEm) !== null,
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
  const naoLidas = Array.isArray(entrada) ? undefined : (entrada as { naoLidas?: unknown }).naoLidas
  return {
    itens: lista.map(decodificarItem),
    naoLidas: typeof naoLidas === 'number' && Number.isInteger(naoLidas) && naoLidas >= 0 ? naoLidas : null,
    disponivel: true,
  }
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
  const naoLidas = consulta.data ? (consulta.data.naoLidas ?? consulta.data.itens.filter((n) => !n.lida).length) : 0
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

/**
 * Marca como lidas as notificações não lidas mostradas (`POST /api/notificacoes { ids }`), quando a lista abre.
 * Pela base de comandos (chave de idempotência e recuperação de resultado incerto); confirmado, recarrega a lista.
 */
export function useMarcarLidas(salaoId: string, visao: NotificacoesVisao, aberto: boolean) {
  const queryClient = useQueryClient()
  const sessao = useShellMe()
  const userId = sessao.data?.id
  const scope = React.useMemo(() => (userId ? { salonId: salaoId, userId } : null), [salaoId, userId])
  const comando = useCommandController({
    scope,
    lane: 'notificacoes:lidas',
    allowedFields: ['ids'],
    send: (payload, chave, signal) =>
      requestJson('/api/notificacoes', (r) => r, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': chave },
        body: JSON.stringify({ ids: payload.ids }),
        signal,
      }),
    onConfirmed: () => queryClient.invalidateQueries({ queryKey: qk.notificacoes.todas(salaoId) }),
  })
  const resposta = visao.estado.status === 'ready' || visao.estado.status === 'stale' ? visao.estado.value : null
  const ids = resposta ? resposta.itens.filter((n) => !n.lida).map((n) => n.id) : []
  const assinatura = ids.join(',')
  // Uma tentativa por abertura: resultado incerto só é refeito na próxima vez que a lista abrir (sem laço de rede).
  const tentadoRef = React.useRef<string | null>(null)
  const { hydrated, status, execute, retry } = comando
  React.useEffect(() => {
    if (!aberto) {
      tentadoRef.current = null
      return
    }
    if (!hydrated || status === 'sending' || tentadoRef.current !== null) return
    if (status === 'uncertain') {
      tentadoRef.current = 'refeito'
      void retry()
      return
    }
    if (!assinatura) return
    tentadoRef.current = assinatura
    void execute({ ids: assinatura.split(',') })
  }, [aberto, hydrated, status, assinatura, execute, retry])
}
