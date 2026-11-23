import posthog from 'posthog-js'

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST

if (token && host) {
  posthog.init(token, {
    api_host: host,
    defaults: '2026-08-30',
    capture_exceptions: true,
    person_profiles: 'identified_only',
    // A agenda e a reserva mostram nome e telefone de cliente: o replay grava só layout e cliques.
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
    },
  })
} else if (process.env.NODE_ENV === 'development') {
  // Aviso, não erro: o app precisa subir para quem roda o projeto sem o .env do PostHog.
  console.warn('PostHog desligado: defina NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN e NEXT_PUBLIC_POSTHOG_HOST para capturar erros e replays.')
}
