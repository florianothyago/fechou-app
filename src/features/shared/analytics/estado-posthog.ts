import type { PostHog } from 'posthog-js'

// Estado do documento. Pode ser consultado pelo erro global sem importar o SDK.
export const estadoPostHog: { cliente?: PostHog } = {}
