import posthog from 'posthog-js'

/**
 * Ponto único das telas com o PostHog. Sem token configurado tudo vira no-op.
 * Nunca envie nome, telefone ou e-mail: identifique só por ids e papel.
 */
const habilitado = Boolean(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST)

type Propriedades = Record<string, string | number | boolean | null | undefined>

export function registrarEvento(nome: string, propriedades: Propriedades = {}): void {
  if (habilitado) posthog.capture(nome, propriedades)
}

export function identificarUsuario(usuario: { id: string; salonId: string; papel: string }): void {
  if (habilitado) posthog.identify(usuario.id, { salon_id: usuario.salonId, papel: usuario.papel })
}

export function encerrarIdentificacao(): void {
  if (habilitado) posthog.reset()
}

export function capturarErroCliente(error: unknown): void {
  if (habilitado) posthog.captureException(error)
}
