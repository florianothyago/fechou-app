// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EventoAoVivo } from '../event-keys'
import { LiveConnection, type ConexaoStatus } from '../live-connection'
import { evento, FakeEventSource, setDocumentHidden } from './fake-event-source'

function criar(extra: { offlineAfterMs?: number } = {}) {
  const eventos: EventoAoVivo[] = []
  const status: Array<[ConexaoStatus, boolean]> = []
  const onOpen = vi.fn()
  const onResync = vi.fn()
  const conexao = new LiveConnection({
    url: '/api/eventos',
    createEventSource: FakeEventSource.factory,
    onEvent: (e) => eventos.push(e),
    onStatus: (s, pausado) => status.push([s, pausado]),
    onOpen,
    onResync,
    backoff: { initialMs: 1_000, maxMs: 4_000 },
    ...extra,
  })
  return { conexao, eventos, status, onOpen, onResync, ultimoStatus: () => status.at(-1)?.[0] }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.reset()
  setDocumentHidden(false)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LiveConnection', () => {
  it('abre um único EventSource em /api/eventos e vira conectado ao abrir', () => {
    const { conexao, ultimoStatus, onOpen, onResync } = criar()
    conexao.start()
    conexao.start()
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.last.url).toBe('/api/eventos')

    FakeEventSource.last.open()
    expect(ultimoStatus()).toBe('conectado')
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onResync).not.toHaveBeenCalled()
    conexao.stop()
  })

  it('entrega eventos válidos, sem nome e com nome, e ignora lixo', () => {
    const { conexao, eventos } = criar()
    conexao.start()
    const es = FakeEventSource.last
    es.open()
    es.message(evento('agendamento.criado', '1'))
    es.named('caixa.fechado', evento('caixa.fechado', '2'))
    es.message('não é json')
    es.message(evento('tipo.desconhecido', '3'))
    expect(eventos.map((e) => e.id)).toEqual(['1', '2'])
    conexao.stop()
  })

  it('queda com retry do navegador: reconectando, sem criar outro EventSource nem pedir resync', () => {
    const { conexao, ultimoStatus, onResync } = criar()
    conexao.start()
    FakeEventSource.last.open()

    FakeEventSource.last.dropRetrying()
    expect(ultimoStatus()).toBe('reconectando')
    expect(FakeEventSource.instances).toHaveLength(1)

    // O navegador reconecta sozinho e reenvia Last-Event-ID: o servidor repete o que faltou.
    FakeEventSource.last.open()
    expect(ultimoStatus()).toBe('conectado')
    expect(onResync).not.toHaveBeenCalled()
    conexao.stop()
  })

  it('fora do ar por mais de offlineAfterMs vira offline e, ao voltar, pede resync', () => {
    const { conexao, ultimoStatus, onResync } = criar({ offlineAfterMs: 10_000 })
    conexao.start()
    FakeEventSource.last.open()
    FakeEventSource.last.dropRetrying()

    vi.advanceTimersByTime(9_999)
    expect(ultimoStatus()).toBe('reconectando')
    vi.advanceTimersByTime(1)
    expect(ultimoStatus()).toBe('offline')

    FakeEventSource.last.open()
    expect(ultimoStatus()).toBe('conectado')
    expect(onResync).toHaveBeenCalledTimes(1)
    conexao.stop()
  })

  it('navegador desistiu (CLOSED): reabre à mão com espera crescente e pede resync', () => {
    const { conexao, ultimoStatus, onResync } = criar({ offlineAfterMs: 60_000 })
    conexao.start()
    FakeEventSource.last.open()

    const primeiro = FakeEventSource.last
    primeiro.failClosed()
    expect(ultimoStatus()).toBe('reconectando')
    expect(FakeEventSource.instances).toHaveLength(1)

    vi.advanceTimersByTime(999)
    expect(FakeEventSource.instances).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(2)

    FakeEventSource.last.failClosed() // 2ª falha: espera 2 s
    vi.advanceTimersByTime(1_999)
    expect(FakeEventSource.instances).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(FakeEventSource.instances).toHaveLength(3)

    FakeEventSource.last.failClosed() // 3ª: 4 s
    vi.advanceTimersByTime(4_000)
    expect(FakeEventSource.instances).toHaveLength(4)
    FakeEventSource.last.failClosed() // 4ª: teto de 4 s
    vi.advanceTimersByTime(4_000)
    expect(FakeEventSource.instances).toHaveLength(5)

    FakeEventSource.last.open()
    expect(ultimoStatus()).toBe('conectado')
    expect(onResync).toHaveBeenCalledTimes(1)
    conexao.stop()
  })

  it('aba escondida pausa: fecha o canal e para de reconectar; ao voltar reabre e pede resync', () => {
    const { conexao, status, ultimoStatus, onResync } = criar()
    conexao.start()
    FakeEventSource.last.open()

    setDocumentHidden(true)
    expect(FakeEventSource.instances[0].closed).toBe(true)
    expect(status.at(-1)).toEqual(['reconectando', true])
    vi.advanceTimersByTime(120_000)
    expect(FakeEventSource.instances).toHaveLength(1)

    setDocumentHidden(false)
    expect(FakeEventSource.instances).toHaveLength(2)
    expect(status.at(-1)).toEqual(['reconectando', false])
    FakeEventSource.last.open()
    expect(ultimoStatus()).toBe('conectado')
    expect(onResync).toHaveBeenCalledTimes(1)
    conexao.stop()
  })

  it('aba que já nasce escondida só conecta quando aparece, sem resync', () => {
    setDocumentHidden(true)
    const { conexao, onResync } = criar()
    conexao.start()
    expect(FakeEventSource.instances).toHaveLength(0)

    setDocumentHidden(false)
    expect(FakeEventSource.instances).toHaveLength(1)
    FakeEventSource.last.open()
    expect(onResync).not.toHaveBeenCalled()
    conexao.stop()
  })

  it('eventos de um EventSource já descartado são ignorados', () => {
    const { conexao, eventos } = criar()
    conexao.start()
    const velho = FakeEventSource.last
    velho.open()
    setDocumentHidden(true)
    velho.message(evento('caixa.fechado'))
    expect(eventos).toHaveLength(0)
    conexao.stop()
  })

  it('perder a rede do navegador vira offline na hora; ao voltar, reabre sem esperar o backoff', () => {
    const { conexao, ultimoStatus } = criar({ offlineAfterMs: 60_000 })
    conexao.start()
    FakeEventSource.last.open()
    FakeEventSource.last.failClosed()
    expect(FakeEventSource.instances).toHaveLength(1)

    window.dispatchEvent(new Event('offline'))
    expect(ultimoStatus()).toBe('offline')

    window.dispatchEvent(new Event('online'))
    expect(FakeEventSource.instances).toHaveLength(2)
    conexao.stop()
  })

  it('sem EventSource no ambiente fica offline em vez de quebrar', () => {
    const status: ConexaoStatus[] = []
    const original = (globalThis as { EventSource?: unknown }).EventSource
    delete (globalThis as { EventSource?: unknown }).EventSource
    try {
      const conexao = new LiveConnection({ url: '/api/eventos', onEvent: () => {}, onStatus: (s) => status.push(s) })
      conexao.start()
      expect(status.at(-1)).toBe('offline')
      conexao.stop()
    } finally {
      if (original) (globalThis as { EventSource?: unknown }).EventSource = original
    }
  })

  it('stop fecha o canal e cancela reconexões', () => {
    const { conexao } = criar()
    conexao.start()
    FakeEventSource.last.failClosed()
    conexao.stop()
    vi.advanceTimersByTime(60_000)
    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.instances[0].closed).toBe(true)
  })
})
