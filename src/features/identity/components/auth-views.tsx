'use client'

import { useState } from 'react'
import { CheckCircle2, Loader2, Scissors } from 'lucide-react'
import type { AuthTab, SafeLoginDraft, SafeRegisterDraft } from '../clients/identity-controller'

const inputClass =
  'w-full px-4 py-3 rounded-2xl border border-gray-200 bg-white text-gray-900 text-base md:text-sm outline-none focus:border-[#F28482] focus:ring-2 focus:ring-[#F28482]/20 transition-all placeholder:text-gray-300'

export interface LoginViewProps {
  values: SafeLoginDraft
  fieldErrors?: Readonly<Record<string, string>>
  error?: string | null
  submitting?: boolean
  onEmailChange: (email: string) => void
  onSubmit: (password: string) => unknown
}

export function LoginView({
  values,
  fieldErrors = {},
  error = null,
  submitting = false,
  onEmailChange,
  onSubmit,
}: LoginViewProps) {
  const [password, setPassword] = useState('')
  const hasError = Boolean(error || fieldErrors.email || fieldErrors.senha)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void onSubmit(password)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div>
        <label htmlFor="login-email" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          value={values.email}
          onChange={e => onEmailChange(e.target.value)}
          placeholder="seu@email.com"
          className={inputClass}
          autoComplete="email"
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.email && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
        )}
      </div>
      <div>
        <label htmlFor="login-password" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Senha
        </label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Sua senha"
          className={inputClass}
          autoComplete="current-password"
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.senha && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.senha}</p>
        )}
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Entrar'}
      </button>
    </form>
  )
}

export interface RegisterViewProps {
  values: SafeRegisterDraft
  fieldErrors?: Readonly<Record<string, string>>
  error?: string | null
  submitting?: boolean
  onFieldChange: (field: 'nome' | 'email' | 'nomeSalao' | 'slug', value: string) => void
  onSubmit: (password: string) => unknown
}

export function RegisterView({
  values,
  fieldErrors = {},
  error = null,
  submitting = false,
  onFieldChange,
  onSubmit,
}: RegisterViewProps) {
  const [password, setPassword] = useState('')
  const hasError = Boolean(error || Object.keys(fieldErrors).length > 0)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void onSubmit(password)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <div>
        <label htmlFor="register-name" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Seu Nome
        </label>
        <input
          id="register-name"
          type="text"
          value={values.nome}
          onChange={e => onFieldChange('nome', e.target.value)}
          placeholder="Maria Silva"
          className={inputClass}
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.nome && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.nome}</p>
        )}
      </div>
      <div>
        <label htmlFor="register-email" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Email
        </label>
        <input
          id="register-email"
          type="email"
          value={values.email}
          onChange={e => onFieldChange('email', e.target.value)}
          placeholder="seu@email.com"
          className={inputClass}
          autoComplete="email"
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.email && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
        )}
      </div>
      <div>
        <label htmlFor="register-password" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Senha
        </label>
        <input
          id="register-password"
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Minimo 6 caracteres"
          className={inputClass}
          autoComplete="new-password"
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.senha && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.senha}</p>
        )}
      </div>
      <div className="pt-1 border-t border-gray-100">
        <p className="text-xs text-gray-600 mb-2">Dados do salao</p>
      </div>
      <div>
        <label htmlFor="register-salon" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Nome do Salao
        </label>
        <input
          id="register-salon"
          type="text"
          value={values.nomeSalao}
          onChange={e => onFieldChange('nomeSalao', e.target.value)}
          placeholder="Studio da Ana"
          className={inputClass}
          disabled={submitting}
          aria-invalid={hasError ? true : undefined}
          aria-describedby={hasError ? 'auth-error' : undefined}
        />
        {fieldErrors.nomeSalao && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.nomeSalao}</p>
        )}
      </div>
      <div>
        <label htmlFor="register-slug" className="text-xs font-semibold text-gray-500 mb-1.5 block">
          Link do Salao
        </label>
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-600 shrink-0">fechou.app/</span>
          <input
            id="register-slug"
            type="text"
            value={values.slug}
            onChange={e => onFieldChange('slug', e.target.value)}
            placeholder="studio-da-ana"
            className={inputClass}
            disabled={submitting}
            aria-invalid={hasError ? true : undefined}
            aria-describedby={hasError ? 'auth-error' : undefined}
          />
        </div>
        {fieldErrors.slug && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.slug}</p>
        )}
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Criar minha conta'}
      </button>
    </form>
  )
}

export interface AccountAccessShellProps {
  tab: AuthTab
  error?: string | null
  statusMessage?: string | null
  submitting?: boolean
  fieldErrors?: Readonly<Record<string, string>>
  loginValues: SafeLoginDraft
  registerValues: SafeRegisterDraft
  onTabChange: (tab: AuthTab) => void
  onLoginEmailChange: (email: string) => void
  onRegisterFieldChange: (field: 'nome' | 'email' | 'nomeSalao' | 'slug', value: string) => void
  onSubmitLogin: (password: string) => unknown
  onSubmitRegister: (password: string) => unknown
}

export function AccountAccessShell({
  tab,
  error = null,
  statusMessage = null,
  submitting = false,
  fieldErrors = {},
  loginValues,
  registerValues,
  onTabChange,
  onLoginEmailChange,
  onRegisterFieldChange,
  onSubmitLogin,
  onSubmitRegister,
}: AccountAccessShellProps) {
  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    nextTab: AuthTab,
  ) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const destination =
      event.key === 'Home' ? 'login' : event.key === 'End' ? 'register' : nextTab
    onTabChange(destination)
    document.getElementById(destination === 'login' ? 'tab-login' : 'tab-register')?.focus()
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center px-4">
      <div className="mb-8 flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F28482] to-[#B5838D] flex items-center justify-center mb-3 shadow-lg">
          <Scissors className="h-8 w-8 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Fechou</h1>
        <p className="text-sm text-gray-600 mt-1">Gestao de salao de beleza</p>
      </div>

      <div className="w-full max-w-sm bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex" role="tablist" aria-label="Acesso à conta">
          <button
            id="tab-login"
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            aria-controls="panel-login"
            tabIndex={tab === 'login' ? 0 : -1}
            onKeyDown={event => handleTabKeyDown(event, 'register')}
            onClick={() => onTabChange('login')}
            className={`flex-1 py-3.5 text-sm font-semibold transition-all ${
              tab === 'login'
                ? 'text-[#944b59] border-b-2 border-[#F28482]'
                : 'text-gray-600 hover:text-gray-700'
            }`}
          >
            Entrar
          </button>
          <button
            id="tab-register"
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            aria-controls="panel-register"
            tabIndex={tab === 'register' ? 0 : -1}
            onKeyDown={event => handleTabKeyDown(event, 'login')}
            onClick={() => onTabChange('register')}
            className={`flex-1 py-3.5 text-sm font-semibold transition-all ${
              tab === 'register'
                ? 'text-[#944b59] border-b-2 border-[#F28482]'
                : 'text-gray-600 hover:text-gray-700'
            }`}
          >
            Criar Conta
          </button>
        </div>

        <div className="p-5">
          {error && (
            <div
              id="auth-error"
              role="alert"
              aria-live="assertive"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm"
            >
              {error}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 p-3 rounded-xl bg-green-50 border border-green-100 text-green-700 text-sm flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
              {statusMessage}
            </div>
          )}

          <section
            id="panel-login"
            role="tabpanel"
            aria-labelledby="tab-login"
            tabIndex={0}
            hidden={tab !== 'login'}
          >
            <LoginView
              values={loginValues}
              fieldErrors={tab === 'login' ? fieldErrors : {}}
              error={tab === 'login' ? error : null}
              submitting={submitting}
              onEmailChange={onLoginEmailChange}
              onSubmit={onSubmitLogin}
            />
          </section>

          <section
            id="panel-register"
            role="tabpanel"
            aria-labelledby="tab-register"
            tabIndex={0}
            hidden={tab !== 'register'}
          >
            <RegisterView
              values={registerValues}
              fieldErrors={tab === 'register' ? fieldErrors : {}}
              error={tab === 'register' ? error : null}
              submitting={submitting}
              onFieldChange={onRegisterFieldChange}
              onSubmit={onSubmitRegister}
            />
          </section>
        </div>
      </div>

      <p className="text-xs text-gray-600 mt-8">Fechou v1.0 MVP</p>
    </div>
  )
}
