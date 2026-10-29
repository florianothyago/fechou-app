'use client'

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query'
import { manterDadoDoMesmoRecurso } from '../query/keep-previous'
import { formatarAtualizadoHa } from './atualizado-ha'
import { chavesDoEvento } from './event-keys'
import { LiveConnection, type ConexaoStatus, type EventSourceFactory } from './live-connection'

export const EVENTOS_URL_PADRAO = '/api/eventos'
export const REFETCH_FALLBACK_MS = 30_000
const COALESCER_MS = 100

export interface LiveEventsState {
  status: ConexaoStatus
  /** Atalho para `status === 'conectado'`. */
  conectado: boolean
  /** Aba escondida: canal fechado de propósito. */
  pausado: boolean
  /**
   * Última vez que o cliente soube de dado novo: canal aberto, evento recebido ou consulta ao vivo concluída.
   * `null` até a primeira. Use para o selo "atualizado há X min" (ver `useAtualizadoHa`).
   */
  ultimaAtualizacao: number | null
  /** `false` com canal aberto; `30000` sem canal. Já aplicado por `useLiveQuery`. */
  refetchInterval: number | false
}

// Sem provider (ex.: teste de componente isolado), o seguro é consultar a cada 30 s.
const SEM_PROVIDER: LiveEventsState = {
  status: 'offline',
  conectado: false,
  pausado: false,
  ultimaAtualizacao: null,
  refetchInterval: REFETCH_FALLBACK_MS,
}

const LiveEventsContext = createContext<LiveEventsState>(SEM_PROVIDER)

export interface LiveEventsProviderProps {
  /** Salão da sessão, vindo do servidor; é o primeiro item de toda chave (`qk`). */
  salaoId: string
  children: ReactNode
  /** Padrão `/api/eventos`. */
  url?: string
  /** Só para testes (EventSource falso). Mantenha a referência estável. */
  createEventSource?: EventSourceFactory
  /** Intervalo de consulta sem canal. Padrão 30 s. */
  fallbackIntervalMs?: number
  /** Agrupa rajadas de eventos numa só invalidação. Padrão 100 ms. */
  coalesceMs?: number
  /** Tempo sem canal até `offline`. Padrão 15 s. */
  offlineAfterMs?: number
}

/**
 * Um único `EventSource` por aba. Cada evento invalida as chaves de `EVENTO_PARA_CHAVES`.
 * Precisa ficar dentro do `QueryProvider`; montar uma vez no layout autenticado (M1.UI-SHELL).
 */
export function LiveEventsProvider({
  salaoId,
  children,
  url = EVENTOS_URL_PADRAO,
  createEventSource,
  fallbackIntervalMs = REFETCH_FALLBACK_MS,
  coalesceMs = COALESCER_MS,
  offlineAfterMs,
}: LiveEventsProviderProps) {
  const queryClient = useQueryClient()
  const [conexao, setConexao] = useState<{ status: ConexaoStatus; pausado: boolean }>({
    status: 'reconectando',
    pausado: false,
  })
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<number | null>(null)

  useEffect(() => {
    const marcar = () => setUltimaAtualizacao(Date.now())
    const pendentes = new Map<string, readonly string[]>()
    let timer: ReturnType<typeof setTimeout> | null = null

    const descarregar = () => {
      timer = null
      const chaves = [...pendentes.values()]
      pendentes.clear()
      for (const queryKey of chaves) void queryClient.invalidateQueries({ queryKey })
    }

    const canal = new LiveConnection({
      url,
      createEventSource,
      offlineAfterMs,
      onEvent: (evento) => {
        marcar()
        for (const chave of chavesDoEvento(evento.tipo, salaoId)) pendentes.set(JSON.stringify(chave), chave)
        timer ??= setTimeout(descarregar, coalesceMs)
      },
      onStatus: (status, pausado) => setConexao({ status, pausado }),
      onOpen: marcar,
      onResync: () => {
        void queryClient.invalidateQueries({ predicate: (consulta) => consulta.meta?.live === true })
      },
    })

    const cancelarInscricao = queryClient.getQueryCache().subscribe((evento) => {
      if (evento.type === 'updated' && evento.action.type === 'success' && evento.query.meta?.live === true) marcar()
    })

    canal.start()
    return () => {
      canal.stop()
      cancelarInscricao()
      if (timer) clearTimeout(timer)
    }
  }, [queryClient, salaoId, url, createEventSource, offlineAfterMs, coalesceMs])

  const valor = useMemo<LiveEventsState>(
    () => ({
      status: conexao.status,
      conectado: conexao.status === 'conectado',
      pausado: conexao.pausado,
      ultimaAtualizacao,
      refetchInterval: conexao.status === 'conectado' ? false : fallbackIntervalMs,
    }),
    [conexao, ultimaAtualizacao, fallbackIntervalMs],
  )

  return <LiveEventsContext.Provider value={valor}>{children}</LiveEventsContext.Provider>
}

/** Estado do canal ao vivo: `status`, `conectado`, `ultimaAtualizacao`. */
export function useLiveEvents(): LiveEventsState {
  return useContext(LiveEventsContext)
}

/**
 * `useQuery` para dados que o canal ao vivo mantém frescos:
 * marca a consulta como ao vivo (`meta.live`), liga `refetchInterval` de 30 s só enquanto o canal está caído
 * (o TanStack não consulta em aba escondida) e mantém o dado anterior ao trocar dia/período do mesmo salão.
 */
export function useLiveQuery<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  options: Omit<UseQueryOptions<TQueryFnData, TError, TData, TQueryKey>, 'refetchInterval'>,
): UseQueryResult<TData, TError> {
  const { refetchInterval } = useLiveEvents()
  return useQuery<TQueryFnData, TError, TData, TQueryKey>({
    placeholderData: manterDadoDoMesmoRecurso<TQueryFnData>(options.queryKey) as UseQueryOptions<
      TQueryFnData,
      TError,
      TData,
      TQueryKey
    >['placeholderData'],
    ...options,
    meta: { ...options.meta, live: true },
    refetchInterval,
  })
}

/** Texto do selo "atualizado há X min", renovado a cada 30 s. `null` até a primeira atualização. */
export function useAtualizadoHa(): string | null {
  const { ultimaAtualizacao } = useLiveEvents()
  const [relogio, setRelogio] = useState(() => Date.now())
  useEffect(() => {
    const intervalo = setInterval(() => setRelogio(Date.now()), 30_000)
    return () => clearInterval(intervalo)
  }, [])
  // O relógio só anda a cada 30 s; nunca fica antes da última atualização (evita "há -1 min").
  return formatarAtualizadoHa(ultimaAtualizacao, Math.max(relogio, ultimaAtualizacao ?? 0))
}
