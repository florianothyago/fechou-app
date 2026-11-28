import type { CaptureResult, PostHog } from 'posthog-js'
import type { Role } from '@/lib/authz'
import { estadoPostHog } from './estado-posthog'

export type UsuarioDaObservabilidade = { id: string; salonId: string; papel: Role }
type Propriedades = Record<string, string | number | boolean | null | undefined>

const ATRIBUTOS_PRIVADOS = new Set(['aria-label', 'title', 'href', 'alt', 'placeholder'])
const CAMPOS_DE_URL = [
  '$current_url', '$pathname', '$referrer',
  '$initial_current_url', '$initial_pathname', '$initial_referrer',
  '$session_entry_url', '$session_entry_pathname', '$session_entry_referrer',
  '$prev_pageview_pathname',
]
const REDIGIDO = '[redigido]'

function redigirUrl(url: string): string {
  const [caminho] = url.split(/[?#]/, 1)
  return caminho
    .replace(/\/(reagendar|marcar-de-novo)\/.+$/, `/$1/${REDIGIDO}`)
    .replace(/\/r\/[A-Za-z0-9_-]{24}\/?$/, `/r/${REDIGIDO}`)
}

function redigirPropriedades(propriedades: object): Record<string, unknown> {
  const redigidas: Record<string, unknown> = { ...propriedades }
  for (const campo of CAMPOS_DE_URL) {
    const valor = redigidas[campo]
    if (typeof valor === 'string') redigidas[campo] = redigirUrl(valor)
  }
  return redigidas
}

function antesDeEnviar(evento: CaptureResult | null): CaptureResult | null {
  if (!estadoPostHog.cliente || !evento) return null

  const properties = redigirPropriedades(evento.properties)
  if (evento.event === '$exception' && Array.isArray(properties.$exception_list)) {
    properties.$exception_list = properties.$exception_list.map((excecao) => {
      if (!excecao || typeof excecao !== 'object') return excecao
      return { ...excecao, value: '' }
    })
  }
  for (const campo of ['$set', '$set_once']) {
    const valor = properties[campo]
    if (valor && typeof valor === 'object') properties[campo] = redigirPropriedades(valor)
  }
  return {
    ...evento,
    properties,
    ...(evento.$set && { $set: redigirPropriedades(evento.$set) }),
    ...(evento.$set_once && { $set_once: redigirPropriedades(evento.$set_once) }),
  }
}

/** O layout logado chama esta função depois que o proxy valida a sessão. */
export function iniciarPostHog(usuario: UsuarioDaObservabilidade, posthog: PostHog): void {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST
  if (estadoPostHog.cliente || !token || !host) return

  estadoPostHog.cliente = posthog
  posthog.init(token, {
    api_host: host,
    defaults: '2026-08-30',
    autocapture: false,
    capture_dead_clicks: false,
    enable_heatmaps: false,
    capture_exceptions: true,
    person_profiles: 'identified_only',
    mask_personal_data_properties: true,
    custom_personal_data_properties: ['token', 'c'],
    enable_recording_console_log: false,
    before_send: antesDeEnviar,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      blockSelector: 'img',
      maskAttributeFn: (atributo, valor) => ATRIBUTOS_PRIVADOS.has(atributo) ? REDIGIDO : valor,
      maskCapturedNetworkRequestFn: (entrada) => ({ ...entrada, name: redigirUrl(entrada.name) }),
      recordBody: false,
      recordHeaders: false,
    },
  })
  posthog.identify(usuario.id, { salon_id: usuario.salonId, papel: usuario.papel })
}

/** Envie só propriedades sem dados pessoais. */
export function registrarEvento(nome: string, propriedades: Propriedades = {}): void {
  estadoPostHog.cliente?.capture(nome, propriedades)
}

export function encerrarIdentificacao(): void {
  const posthog = estadoPostHog.cliente
  if (!posthog) return

  estadoPostHog.cliente = undefined
  posthog.stopSessionRecording()
  posthog.reset()
}

export function capturarErroCliente(error: unknown): void {
  estadoPostHog.cliente?.captureException(error)
}
