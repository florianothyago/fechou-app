import {
  describeIdentityError,
  loginWithCredentials,
  normalizeSlugInput,
  registerManagerAccount,
  slugifySalonName,
  type LoginInput,
  type LoginResponse,
  type RegisterInput,
  type RegisterResponse,
} from './identity-client'

export type AuthTab = 'login' | 'register'

export interface SafeLoginDraft {
  readonly email: string
}

export interface SafeRegisterDraft {
  readonly nome: string
  readonly email: string
  readonly nomeSalao: string
  readonly slug: string
  readonly slugEditedManually: boolean
}

export interface AccountAuthState {
  readonly tab: AuthTab
  readonly submitting: boolean
  readonly error: string | null
  readonly statusMessage: string | null
  readonly fieldErrors: Readonly<Record<string, string>>
  readonly loginDraft: SafeLoginDraft
  readonly registerDraft: SafeRegisterDraft
  readonly destination: string | null
}

export interface AccountAuthController {
  getState(): AccountAuthState
  setTab(tab: AuthTab): AccountAuthState
  updateLoginEmail(email: string): AccountAuthState
  updateRegisterField(
    field: 'nome' | 'email' | 'nomeSalao' | 'slug',
    value: string,
  ): AccountAuthState
  submitLogin(password: string): Promise<AccountAuthState>
  submitRegister(password: string): Promise<AccountAuthState>
}

export interface AccountAuthControllerDeps {
  login?: (input: LoginInput, signal?: AbortSignal) => Promise<LoginResponse>
  register?: (input: RegisterInput, signal?: AbortSignal) => Promise<RegisterResponse>
  onNavigate?: (destination: string) => void
  onChange?: (state: AccountAuthState) => void
}

const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function resolveLoginDestination(role: 'gestor' | 'profissional'): '/' | '/profissional' {
  return role === 'profissional' ? '/profissional' : '/'
}

export function resolvePostRegisterDestination(): '/onboarding' {
  return '/onboarding'
}

export function validateLoginInput(input: LoginInput): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!input.email.trim()) {
    errors.email = 'Informe seu email.'
  }
  if (!input.senha) {
    errors.senha = 'Informe sua senha.'
  }
  return errors
}

export function validateRegisterInput(input: RegisterInput): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!input.nome.trim()) {
    errors.nome = 'Informe seu nome.'
  }
  if (!input.email.trim()) {
    errors.email = 'Informe seu email.'
  }
  if (!input.senha) {
    errors.senha = 'Informe uma senha.'
  } else if (input.senha.length < 6) {
    errors.senha = 'Senha deve ter pelo menos 6 caracteres.'
  }
  if (!input.nomeSalao.trim()) {
    errors.nomeSalao = 'Informe o nome do salão.'
  }
  const normalizedSlug = normalizeSlugInput(input.slug)
  if (!normalizedSlug) {
    errors.slug = 'Informe o link público do salão.'
  } else if (!VALID_SLUG.test(normalizedSlug)) {
    errors.slug = 'Use apenas letras minúsculas, números e hífens.'
  }
  return errors
}

/**
 * Controlador de autenticação de conta (login e cadastro).
 * Nunca persiste senha em storage e preserva campos seguros quando uma submissão falha.
 */
export function createAccountAuthController(
  deps: AccountAuthControllerDeps = {},
): AccountAuthController {
  const doLogin = deps.login ?? loginWithCredentials
  const doRegister = deps.register ?? registerManagerAccount

  let state: AccountAuthState = {
    tab: 'login',
    submitting: false,
    error: null,
    statusMessage: null,
    fieldErrors: {},
    loginDraft: { email: '' },
    registerDraft: {
      nome: '',
      email: '',
      nomeSalao: '',
      slug: '',
      slugEditedManually: false,
    },
    destination: null,
  }

  const publish = (next: AccountAuthState): AccountAuthState => {
    state = next
    deps.onChange?.(state)
    return state
  }

  return {
    getState: () => state,

    setTab(tab) {
      if (state.submitting) return state
      return publish({
        ...state,
        tab,
        error: null,
        statusMessage: null,
        fieldErrors: {},
      })
    },

    updateLoginEmail(email) {
      const nextErrors = { ...state.fieldErrors }
      delete nextErrors.email
      return publish({
        ...state,
        error: null,
        fieldErrors: nextErrors,
        loginDraft: { email },
      })
    },

    updateRegisterField(field, value) {
      const nextErrors = { ...state.fieldErrors }
      delete nextErrors[field]
      const draft = state.registerDraft

      if (field === 'nomeSalao') {
        const autoSlug = draft.slugEditedManually ? draft.slug : slugifySalonName(value)
        if (!draft.slugEditedManually) delete nextErrors.slug
        return publish({
          ...state,
          error: null,
          fieldErrors: nextErrors,
          registerDraft: {
            ...draft,
            nomeSalao: value,
            slug: autoSlug,
          },
        })
      }

      if (field === 'slug') {
        return publish({
          ...state,
          error: null,
          fieldErrors: nextErrors,
          registerDraft: {
            ...draft,
            slug: normalizeSlugInput(value),
            slugEditedManually: value.trim().length > 0,
          },
        })
      }

      return publish({
        ...state,
        error: null,
        fieldErrors: nextErrors,
        registerDraft: {
          ...draft,
          [field]: value,
        },
      })
    },

    async submitLogin(password) {
      if (state.submitting) return state
      const fieldErrors = validateLoginInput({
        email: state.loginDraft.email,
        senha: password,
      })
      if (Object.keys(fieldErrors).length > 0) {
        return publish({
          ...state,
          fieldErrors,
          error: 'Preencha email e senha.',
          statusMessage: null,
        })
      }

      publish({
        ...state,
        submitting: true,
        error: null,
        statusMessage: null,
        fieldErrors: {},
      })

      try {
        const response = await doLogin({
          email: state.loginDraft.email,
          senha: password,
        })
        const destination = resolveLoginDestination(response.papel)
        const next = publish({
          ...state,
          submitting: false,
          error: null,
          statusMessage: `Bem-vinda, ${response.nome}! Redirecionando…`,
          destination,
        })
        deps.onNavigate?.(destination)
        return next
      } catch (err) {
        return publish({
          ...state,
          submitting: false,
          error: describeIdentityError(err, 'login'),
          statusMessage: null,
        })
      }
    },

    async submitRegister(password) {
      if (state.submitting) return state
      const input: RegisterInput = {
        nome: state.registerDraft.nome,
        email: state.registerDraft.email,
        senha: password,
        nomeSalao: state.registerDraft.nomeSalao,
        slug: state.registerDraft.slug,
      }
      const fieldErrors = validateRegisterInput(input)
      if (Object.keys(fieldErrors).length > 0) {
        const firstMessage =
          fieldErrors.senha ??
          fieldErrors.slug ??
          'Preencha todos os campos obrigatórios.'
        return publish({
          ...state,
          fieldErrors,
          error: firstMessage,
          statusMessage: null,
        })
      }

      publish({
        ...state,
        submitting: true,
        error: null,
        statusMessage: null,
        fieldErrors: {},
      })

      try {
        await doRegister(input)
        const destination = resolvePostRegisterDestination()
        const next = publish({
          ...state,
          submitting: false,
          error: null,
          // Confirmação persistente sem exigir segundo login manual por timer
          statusMessage: 'Conta criada com sucesso! Iniciando configuração do salão…',
          destination,
        })
        deps.onNavigate?.(destination)
        return next
      } catch (err) {
        return publish({
          ...state,
          submitting: false,
          error: describeIdentityError(err, 'register'),
          statusMessage: null,
        })
      }
    },
  }
}
