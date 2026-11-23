import type { GatewayResult, MessagingGateway } from '../application/ports/IComunicacaoRepository'
import { normalizeWhatsApp } from '../domain/MessagePolicy'

interface EvolutionConfig {
  enabled?: boolean
  baseUrl: string
  instance: string
  apiKey: string
  salonId: string
  fetcher?: typeof fetch
  timeoutMs?: number
}

const localHttpHosts = new Set(['127.0.0.1', 'localhost', '[::1]', 'evolution'])
const maxTimeoutMs = 5000

function getSendUrl(config: EvolutionConfig): string | null {
  const url = URL.parse(config.baseUrl)
  if (
    !url || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && localHttpHosts.has(url.hostname))) ||
    !/^[A-Za-z0-9_-]+$/.test(config.instance) || !/^[\x21-\x7e]+$/.test(config.apiKey) || !config.salonId.trim()
  ) return null

  return `${url.origin}/message/sendText/${config.instance}`
}

function getTextMessage(payload: Record<string, unknown>) {
  const v3 = payload.canal === 'WHATSAPP_API'
  const destino = payload.destino
  const phone = v3
    ? (destino && typeof destino === 'object' && 'telefoneE164' in destino ? destino.telefoneE164 : null)
    : payload.telefone
  const text = v3 ? payload.texto : payload.conteudo
  if (typeof phone !== 'string' || !/^\+?[\d() .-]+$/.test(phone) || typeof text !== 'string' || !text.trim()) {
    return null
  }

  const number = normalizeWhatsApp(phone)
  return number ? { number, text } : null
}

export class EvolutionWhatsAppGateway implements MessagingGateway {
  // URL, instance and credentials come from server configuration for one salon.
  constructor(private readonly config: EvolutionConfig) {}

  async send({ payload }: Parameters<MessagingGateway['send']>[0]): Promise<GatewayResult> {
    if (this.config.enabled !== true) {
      return { ok: false, error: 'ENTREGA_EXTERNA_DESABILITADA' }
    }
    const url = getSendUrl(this.config)
    if (!url) return { ok: false, error: 'EVOLUTION_CONFIG_INVALIDA' }
    if (payload.salonId !== this.config.salonId) return { ok: false, error: 'EVOLUTION_SALAO_INVALIDO' }

    const message = getTextMessage(payload)
    if (!message) return { ok: false, error: 'EVOLUTION_MENSAGEM_INVALIDA' }

    const controller = new AbortController()
    const { timeoutMs } = this.config
    const deadline = timeoutMs !== undefined && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? Math.min(maxTimeoutMs, timeoutMs)
      : maxTimeoutMs
    const timeout = setTimeout(() => controller.abort(), deadline)
    try {
      const response = await (this.config.fetcher ?? fetch)(url, {
        method: 'POST',
        redirect: 'error',
        headers: { apikey: this.config.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify(message),
        signal: controller.signal,
      })
      if (!response.ok) {
        void response.body?.cancel().catch(() => {})
        const rejectedBeforeSend = [400, 401, 403, 404].includes(response.status)
        return {
          ok: false,
          error: `EVOLUTION_HTTP_${response.status}`,
          ...(rejectedBeforeSend ? {} : { uncertain: true }),
        }
      }

      const receipt = await response.json().catch(error => {
        if (error instanceof SyntaxError) return null
        throw error
      })
      if (typeof receipt?.key?.id !== 'string' || !receipt.key.id.trim()) {
        return { ok: false, error: 'EVOLUTION_RESPOSTA_INVALIDA', uncertain: true }
      }
      return { ok: true, providerMessageId: receipt.key.id }
    } catch {
      return {
        ok: false,
        error: controller.signal.aborted ? 'EVOLUTION_RESULTADO_INCERTO_TIMEOUT' : 'EVOLUTION_RESULTADO_INCERTO_REDE',
        uncertain: true,
      }
    } finally {
      clearTimeout(timeout)
    }
  }
}
