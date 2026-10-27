import { z } from 'zod'
import { HttpError, requestJson } from '@/features/shared/http/request-json'

const loginResponseSchema = z.object({
  ok: z.literal(true),
  nome: z.string().min(1),
  papel: z.enum(['gestor', 'profissional']),
})

const registerResponseSchema = z.object({
  ok: z.literal(true),
  nome: z.string().min(1),
  slug: z.string().min(1),
})

const invitePreviewSchema = z.object({
  ok: z.literal(true).optional(),
  email: z.string().email(),
  profissionalId: z.string().min(1),
  profissionalNome: z.string().min(1),
  salonNome: z.string().min(1),
})

const acceptInviteResponseSchema = z.object({
  ok: z.literal(true),
  redirect: z.string().min(1).optional(),
  usuario: z
    .object({
      id: z.string().min(1),
      email: z.string().email(),
      nome: z.string().min(1),
      role: z.enum(['gestor', 'profissional']).optional(),
    })
    .optional(),
})

export type LoginResponse = z.infer<typeof loginResponseSchema>
export type RegisterResponse = z.infer<typeof registerResponseSchema>
export type InvitePreviewResponse = z.infer<typeof invitePreviewSchema>
export type AcceptInviteResponse = z.infer<typeof acceptInviteResponseSchema>

export interface LoginInput {
  email: string
  senha: string
}

export interface RegisterInput {
  nome: string
  email: string
  senha: string
  nomeSalao: string
  slug: string
}

export interface AcceptInviteInput {
  token: string
  senha: string
}

export function slugifySalonName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function normalizeSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function describeIdentityError(
  error: unknown,
  context: 'login' | 'register' | 'invite',
): string {
  if (error instanceof HttpError) {
    if (error.kind === 'rate-limited') {
      return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.'
    }
    if (error.kind === 'network') {
      return 'Sem conexão com o servidor. Verifique sua rede e tente novamente.'
    }
    if (error.kind === 'unauthenticated' && context === 'login') {
      return 'Email ou senha incorretos.'
    }
    if (error.kind === 'forbidden' && context === 'login') {
      return 'Acesso indisponível: profissional inativa ou sem permissão.'
    }
    if (error.kind === 'conflict' && context === 'register') {
      return 'Email ou link do salão já cadastrado. Escolha outro e tente novamente.'
    }
    if (error.kind === 'conflict' && context === 'invite') {
      return 'Este convite já foi utilizado ou o email já possui acesso.'
    }
    if (error.kind === 'validation') {
      return context === 'invite'
        ? 'Link de convite inválido ou expirado.'
        : 'Confira os campos informados e tente novamente.'
    }
    return error.message
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return 'Não foi possível concluir a solicitação.'
}

export function loginWithCredentials(
  input: LoginInput,
  signal?: AbortSignal,
): Promise<LoginResponse> {
  return requestJson(
    '/api/auth/login',
    value => loginResponseSchema.parse(value),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: input.email.trim(),
        senha: input.senha,
      }),
      signal,
    },
  )
}

export function registerManagerAccount(
  input: RegisterInput,
  signal?: AbortSignal,
): Promise<RegisterResponse> {
  return requestJson(
    '/api/auth/register',
    value => registerResponseSchema.parse(value),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome: input.nome.trim(),
        email: input.email.trim(),
        senha: input.senha,
        nomeSalao: input.nomeSalao.trim(),
        slug: normalizeSlugInput(input.slug),
      }),
      signal,
    },
  )
}

export function previewProfessionalInvite(
  token: string,
  signal?: AbortSignal,
): Promise<InvitePreviewResponse> {
  const query = new URLSearchParams({ token: token.trim() })
  return requestJson(
    `/api/auth/aceitar-convite?${query.toString()}`,
    value => invitePreviewSchema.parse(value),
    { signal },
  )
}

export function acceptProfessionalInvite(
  input: AcceptInviteInput,
  signal?: AbortSignal,
): Promise<AcceptInviteResponse> {
  return requestJson(
    '/api/auth/aceitar-convite',
    value => acceptInviteResponseSchema.parse(value),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: input.token.trim(),
        senha: input.senha,
      }),
      signal,
    },
  )
}
