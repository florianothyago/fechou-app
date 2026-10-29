import type { EventSourceLike } from '../live-connection'

const CONNECTING = 0
const OPEN = 1
const CLOSED = 2

/** EventSource falso: o teste decide quando abre, recebe mensagem ou falha. */
export class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = []
  static reset(): void {
    FakeEventSource.instances = []
  }
  static get last(): FakeEventSource {
    const ultimo = FakeEventSource.instances.at(-1)
    if (!ultimo) throw new Error('nenhum EventSource criado')
    return ultimo
  }
  static factory = (url: string): FakeEventSource => new FakeEventSource(url)

  readyState = CONNECTING
  closed = false
  onopen: ((evento: unknown) => void) | null = null
  onmessage: ((evento: { data: unknown }) => void) | null = null
  onerror: ((evento: unknown) => void) | null = null
  private readonly ouvintes = new Map<string, Array<(evento: { data: unknown }) => void>>()

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this)
  }

  addEventListener(tipo: string, ouvinte: (evento: { data: unknown }) => void): void {
    this.ouvintes.set(tipo, [...(this.ouvintes.get(tipo) ?? []), ouvinte])
  }

  close(): void {
    this.closed = true
    this.readyState = CLOSED
  }

  open(): void {
    this.readyState = OPEN
    this.onopen?.({})
  }

  /** Mensagem sem nome (`data:` apenas), como o contrato prevê. */
  message(corpo: unknown): void {
    this.onmessage?.({ data: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) })
  }

  /** Mensagem com `event: <tipo>`: o navegador chama só o ouvinte nomeado. */
  named(tipo: string, corpo: unknown): void {
    for (const ouvinte of this.ouvintes.get(tipo) ?? []) ouvinte({ data: JSON.stringify(corpo) })
  }

  /** O navegador perdeu a rede e tenta sozinho (reenvia Last-Event-ID). */
  dropRetrying(): void {
    this.readyState = CONNECTING
    this.onerror?.({})
  }

  /** O navegador desistiu (ex.: HTTP 401/500). */
  failClosed(): void {
    this.readyState = CLOSED
    this.onerror?.({})
  }
}

export function setDocumentHidden(oculto: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculto })
  document.dispatchEvent(new Event('visibilitychange'))
}

export function evento(tipo: string, id = '1') {
  return { id, tipo, recurso: 'agendamento', recursoId: 'ag-1', ocorridoEm: '2026-10-29T12:00:00.000Z' }
}
