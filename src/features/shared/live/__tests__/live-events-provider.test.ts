// @vitest-environment jsdom
// Arquivo .ts (o projeto "node" do Vitest só coleta src/**/*.test.ts), por isso sem JSX; children vai nas props por causa dos tipos.
/* eslint-disable react/no-children-prop */
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryProvider } from '../../query/query-provider'
import { qk } from '../../query/query-keys'
import { formatarAtualizadoHa } from '../atualizado-ha'
import { LiveEventsProvider, useLiveEvents, useLiveQuery, type LiveEventsProviderProps } from '../live-events-provider'
import { evento, FakeEventSource, setDocumentHidden } from './fake-event-source'

const S = 'salao-1'

function novoClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } })
}

function wrapperDe(client: QueryClient, props: Partial<Omit<LiveEventsProviderProps, 'children'>> = {}) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryProvider, {
      client,
      children: createElement(LiveEventsProvider, {
        salaoId: S,
        createEventSource: FakeEventSource.factory,
        coalesceMs: 0,
        ...props,
        children,
      }),
    })
  }
}

beforeEach(() => {
  FakeEventSource.reset()
  setDocumentHidden(false)
})

afterEach(() => {
  setDocumentHidden(false)
})

describe('LiveEventsProvider', () => {
  it('abre um único EventSource e expõe o estado da conexão', () => {
    const client = novoClient()
    const { result, unmount } = renderHook(() => useLiveEvents(), { wrapper: wrapperDe(client) })
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.last.url).toBe('/api/eventos')
    expect(result.current.status).toBe('reconectando')

    act(() => FakeEventSource.last.open())
    expect(result.current.status).toBe('conectado')
    expect(result.current.conectado).toBe(true)
    expect(result.current.refetchInterval).toBe(false)
    expect(result.current.ultimaAtualizacao).not.toBeNull()

    unmount()
    expect(FakeEventSource.last.closed).toBe(true)
  })

  it('evento invalida só as chaves do mapa, escopadas ao salão', async () => {
    const client = novoClient()
    const invalidar = vi.spyOn(client, 'invalidateQueries')
    renderHook(() => useLiveEvents(), { wrapper: wrapperDe(client) })
    act(() => FakeEventSource.last.open())

    act(() => FakeEventSource.last.message(evento('repasse.registrado')))
    await waitFor(() => expect(invalidar).toHaveBeenCalledTimes(3))

    const chaves = invalidar.mock.calls.map(([filtro]) => filtro?.queryKey)
    expect(chaves).toEqual([qk.financeiro.repasses.prefixo(S), qk.financeiro.mes.prefixo(S), qk.ganhos.todas(S)])
  })

  it('rajada de eventos vira uma invalidação por chave (sem repetir)', async () => {
    const client = novoClient()
    const invalidar = vi.spyOn(client, 'invalidateQueries')
    renderHook(() => useLiveEvents(), { wrapper: wrapperDe(client, { coalesceMs: 20 }) })
    act(() => FakeEventSource.last.open())

    act(() => {
      FakeEventSource.last.message(evento('caixa.fechado', '1'))
      FakeEventSource.last.message(evento('despesa.lancada', '2'))
    })
    await waitFor(() => expect(invalidar).toHaveBeenCalled())
    const chaves = invalidar.mock.calls.map(([filtro]) => JSON.stringify(filtro?.queryKey))
    expect(new Set(chaves).size).toBe(chaves.length)
    expect(chaves).toHaveLength(4) // dia, despesas, painel, mês
  })

  it('refaz de verdade a consulta ao vivo da chave atingida e não toca nas outras', async () => {
    const client = novoClient()
    const agenda = vi.fn(async () => 'agenda')
    const financeiro = vi.fn(async () => 'financeiro')
    renderHook(
      () => {
        useLiveQuery({ queryKey: qk.agenda.dia(S, '2026-10-29'), queryFn: agenda })
        useLiveQuery({ queryKey: qk.financeiro.dia(S, '2026-10-29'), queryFn: financeiro })
      },
      { wrapper: wrapperDe(client) },
    )
    await waitFor(() => expect(agenda).toHaveBeenCalledTimes(1))
    act(() => FakeEventSource.last.open())

    act(() => FakeEventSource.last.message(evento('atendimento.chegada')))
    await waitFor(() => expect(agenda).toHaveBeenCalledTimes(2))
    expect(financeiro).toHaveBeenCalledTimes(1)
  })

  it('sem canal as consultas ao vivo caem no refetch periódico; com canal, não', async () => {
    const client = novoClient()
    const buscar = vi.fn(async () => 'ok')
    const { result } = renderHook(
      () => {
        useLiveQuery({ queryKey: qk.agenda.dia(S, '2026-10-29'), queryFn: buscar })
        return useLiveEvents()
      },
      { wrapper: wrapperDe(client, { fallbackIntervalMs: 30 }) },
    )
    expect(result.current.refetchInterval).toBe(30)
    await waitFor(() => expect(buscar.mock.calls.length).toBeGreaterThanOrEqual(3))

    act(() => FakeEventSource.last.open())
    expect(result.current.refetchInterval).toBe(false)
    const antes = buscar.mock.calls.length
    await new Promise((r) => setTimeout(r, 150))
    expect(buscar.mock.calls.length).toBe(antes)

    act(() => FakeEventSource.last.dropRetrying())
    expect(result.current.refetchInterval).toBe(30)
    await waitFor(() => expect(buscar.mock.calls.length).toBeGreaterThan(antes))
  })

  it('o fallback usa 30 s por padrão', () => {
    const client = novoClient()
    const { result } = renderHook(() => useLiveEvents(), { wrapper: wrapperDe(client) })
    expect(result.current.refetchInterval).toBe(30_000)
  })

  it('aba escondida pausa o canal; ao voltar, reabre e refaz as consultas ao vivo', async () => {
    const client = novoClient()
    const buscar = vi.fn(async () => 'ok')
    const { result } = renderHook(
      () => {
        useLiveQuery({ queryKey: qk.agenda.dia(S, '2026-10-29'), queryFn: buscar })
        return useLiveEvents()
      },
      { wrapper: wrapperDe(client) },
    )
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(1))
    act(() => FakeEventSource.last.open())

    act(() => setDocumentHidden(true))
    expect(FakeEventSource.instances[0].closed).toBe(true)
    expect(result.current.pausado).toBe(true)

    act(() => setDocumentHidden(false))
    expect(FakeEventSource.instances).toHaveLength(2)
    expect(result.current.pausado).toBe(false)
    act(() => FakeEventSource.last.open())
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(2))
  })

  it('consulta ao vivo concluída atualiza o horário da última atualização', async () => {
    const client = novoClient()
    const { result } = renderHook(
      () => {
        useLiveQuery({ queryKey: qk.agenda.dia(S, '2026-10-29'), queryFn: async () => 'ok' })
        return useLiveEvents()
      },
      { wrapper: wrapperDe(client) },
    )
    await waitFor(() => expect(result.current.ultimaAtualizacao).not.toBeNull())
  })

  it('sem provider o padrão é o seguro: offline com refetch de 30 s', () => {
    const { result } = renderHook(() => useLiveEvents())
    expect(result.current.status).toBe('offline')
    expect(result.current.refetchInterval).toBe(30_000)
  })
})

describe('formatarAtualizadoHa', () => {
  const agora = Date.UTC(2026, 9, 29, 12, 0, 0)
  it('formata agora, minutos, horas e dias', () => {
    expect(formatarAtualizadoHa(null, agora)).toBeNull()
    expect(formatarAtualizadoHa(agora - 20_000, agora)).toBe('atualizado agora')
    expect(formatarAtualizadoHa(agora - 5 * 60_000, agora)).toBe('atualizado há 5 min')
    expect(formatarAtualizadoHa(agora - 3 * 3_600_000, agora)).toBe('atualizado há 3 h')
    expect(formatarAtualizadoHa(agora - 50 * 3_600_000, agora)).toBe('atualizado há 2 d')
  })
})
