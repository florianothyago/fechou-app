import { EVENTO_TIPOS, lerEventoAoVivo, type EventoAoVivo } from './event-keys'

/**
 * `conectado`: canal aberto, o servidor avisa cada mudança.
 * `reconectando`: caiu há pouco (ou ainda abrindo / aba escondida); tentando de novo.
 * `offline`: sem canal há mais de `offlineAfterMs`, sem rede ou sem `EventSource`.
 * Em `reconectando` e `offline` as consultas ao vivo caem no refetch de 30 s.
 */
export type ConexaoStatus = 'conectado' | 'reconectando' | 'offline'

/** Parte do `EventSource` do navegador que a conexão usa (permite um falso nos testes). */
export interface EventSourceLike {
  readonly readyState: number
  onopen: ((evento: unknown) => void) | null
  onmessage: ((evento: { data: unknown }) => void) | null
  onerror: ((evento: unknown) => void) | null
  addEventListener(tipo: string, ouvinte: (evento: { data: unknown }) => void): void
  close(): void
}

export type EventSourceFactory = (url: string) => EventSourceLike

export interface LiveConnectionOptions {
  url: string
  /** Padrão: `new EventSource(url)` do navegador. */
  createEventSource?: EventSourceFactory
  onEvent(evento: EventoAoVivo): void
  /** Chamado a cada mudança de status ou de pausa. */
  onStatus(status: ConexaoStatus, pausado: boolean): void
  /** Canal confirmado aberto (a cada abertura). */
  onOpen?(): void
  /**
   * O canal reabriu sem garantia de reenvio dos eventos perdidos (objeto novo não leva `Last-Event-ID`,
   * aba voltou de pausa ou ficou `offline` por muito tempo). Quem ouve deve refazer as consultas ao vivo.
   */
  onResync?(): void
  /** Tempo sem canal até declarar `offline`. Padrão 15 s. */
  offlineAfterMs?: number
  /** Espera entre tentativas manuais: dobra a cada falha, de `initialMs` até `maxMs`. */
  backoff?: { initialMs?: number; maxMs?: number }
}

const CLOSED = 2

/**
 * Um único `EventSource` por aba para `/api/eventos`.
 *
 * - O navegador reconecta sozinho (estado CONNECTING) e reenvia `Last-Event-ID`: nada a fazer além de mostrar `reconectando`.
 * - Se o navegador desiste (estado CLOSED, ex.: resposta 401/5xx), fechamos e reabrimos manualmente com espera crescente;
 *   o objeto novo não leva `Last-Event-ID`, então marcamos `onResync`.
 * - Aba escondida: fecha o canal (pausa). Ao voltar, reabre e pede `onResync`.
 * - Sem rede (`offline` do navegador): status `offline` na hora; ao voltar a rede, reabre sem esperar.
 */
export class LiveConnection {
  private es: EventSourceLike | null = null
  private status: ConexaoStatus = 'reconectando'
  private pausado = false
  private parado = true
  private precisaResync = false
  private jaConectou = false
  private tentativas = 0
  private timerReconexao: ReturnType<typeof setTimeout> | null = null
  private timerOffline: ReturnType<typeof setTimeout> | null = null
  private readonly offlineAfterMs: number
  private readonly backoffInicial: number
  private readonly backoffMax: number

  constructor(private readonly opcoes: LiveConnectionOptions) {
    this.offlineAfterMs = opcoes.offlineAfterMs ?? 15_000
    this.backoffInicial = opcoes.backoff?.initialMs ?? 1_000
    this.backoffMax = opcoes.backoff?.maxMs ?? 30_000
  }

  start(): void {
    if (!this.parado) return
    this.parado = false
    document.addEventListener('visibilitychange', this.aoMudarVisibilidade)
    window.addEventListener('online', this.aoVoltarRede)
    window.addEventListener('offline', this.aoPerderRede)

    if (document.hidden) {
      this.pausado = true
      this.publicar()
      return
    }
    if (navigator.onLine === false) this.mudarStatus('offline')
    this.conectar()
  }

  stop(): void {
    if (this.parado) return
    this.parado = true
    document.removeEventListener('visibilitychange', this.aoMudarVisibilidade)
    window.removeEventListener('online', this.aoVoltarRede)
    window.removeEventListener('offline', this.aoPerderRede)
    this.fechar()
    this.limparTimers()
  }

  private conectar = (): void => {
    if (this.parado || this.pausado || this.es) return
    this.limparTimerReconexao()

    const fabrica = this.opcoes.createEventSource ?? padraoDoNavegador()
    if (!fabrica) {
      this.mudarStatus('offline')
      return
    }

    let es: EventSourceLike
    try {
      es = fabrica(this.opcoes.url)
    } catch {
      this.mudarStatus('offline')
      this.agendarReconexao()
      return
    }
    this.es = es
    if (this.status !== 'conectado') this.iniciarRelogioOffline()

    es.onopen = () => {
      if (this.es !== es) return
      this.tentativas = 0
      this.limparTimerOffline()
      const resync = this.precisaResync
      this.precisaResync = false
      this.jaConectou = true
      this.mudarStatus('conectado')
      this.opcoes.onOpen?.()
      if (resync) this.opcoes.onResync?.()
    }

    const aoReceber = (evento: { data: unknown }) => {
      if (this.es !== es) return
      const lido = lerEventoAoVivo(evento.data)
      if (lido) this.opcoes.onEvent(lido)
    }
    es.onmessage = aoReceber
    // Se o servidor nomear o evento (`event: <tipo>`), o navegador não chama onmessage.
    for (const tipo of EVENTO_TIPOS) es.addEventListener(tipo, aoReceber)

    es.onerror = () => {
      if (this.es !== es) return
      this.marcarQueda()
      if (es.readyState === CLOSED) {
        // O navegador desistiu: reabrir à mão (sem Last-Event-ID, então precisa de resync).
        es.close()
        this.es = null
        this.precisaResync = true
        this.agendarReconexao()
      }
    }
  }

  private marcarQueda(): void {
    if (this.status === 'conectado') this.mudarStatus('reconectando')
    this.iniciarRelogioOffline()
  }

  private iniciarRelogioOffline(): void {
    if (this.timerOffline) return
    this.timerOffline = setTimeout(() => {
      this.timerOffline = null
      if (this.parado || this.pausado || this.status === 'conectado') return
      // Fora do ar por tempo demais: o servidor pode não conseguir reenviar tudo.
      this.precisaResync = true
      this.mudarStatus('offline')
    }, this.offlineAfterMs)
  }

  private agendarReconexao(): void {
    if (this.parado || this.pausado || this.timerReconexao) return
    const espera = Math.min(this.backoffInicial * 2 ** this.tentativas, this.backoffMax)
    this.tentativas += 1
    this.timerReconexao = setTimeout(() => {
      this.timerReconexao = null
      this.conectar()
    }, espera)
  }

  private aoMudarVisibilidade = (): void => {
    if (this.parado) return
    if (document.hidden) {
      if (this.pausado) return
      this.pausado = true
      if (this.jaConectou) this.precisaResync = true
      this.fechar()
      this.limparTimers()
      this.status = 'reconectando'
      this.publicar()
      return
    }
    if (!this.pausado) return
    this.pausado = false
    this.tentativas = 0
    this.publicar()
    this.conectar()
  }

  private aoVoltarRede = (): void => {
    if (this.parado || this.pausado) return
    if (this.es && this.es.readyState !== CLOSED) return
    this.tentativas = 0
    this.limparTimerReconexao()
    this.conectar()
  }

  private aoPerderRede = (): void => {
    if (this.parado) return
    this.precisaResync = true
    this.limparTimerOffline()
    this.mudarStatus('offline')
  }

  private mudarStatus(status: ConexaoStatus): void {
    if (this.status === status) return
    this.status = status
    this.publicar()
  }

  private publicar(): void {
    this.opcoes.onStatus(this.status, this.pausado)
  }

  private fechar(): void {
    const es = this.es
    this.es = null
    if (es) {
      es.onopen = null
      es.onmessage = null
      es.onerror = null
      es.close()
    }
  }

  private limparTimerReconexao(): void {
    if (this.timerReconexao) clearTimeout(this.timerReconexao)
    this.timerReconexao = null
  }

  private limparTimerOffline(): void {
    if (this.timerOffline) clearTimeout(this.timerOffline)
    this.timerOffline = null
  }

  private limparTimers(): void {
    this.limparTimerReconexao()
    this.limparTimerOffline()
  }
}

function padraoDoNavegador(): EventSourceFactory | null {
  if (typeof EventSource === 'undefined') return null
  return (url) => new EventSource(url) as unknown as EventSourceLike
}
