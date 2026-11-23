'use client'

import { useState } from 'react'
import { Loader2, Scissors, CheckCircle2 } from 'lucide-react'
import posthog from 'posthog-js'

const posthogEnabled = Boolean(
  process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN && process.env.NEXT_PUBLIC_POSTHOG_HOST,
)

export default function LoginPage() {

  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  // Login
  const [loginEmail, setLoginEmail] = useState('')
  const [loginSenha, setLoginSenha] = useState('')

  // Register
  const [regNome, setRegNome] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regSenha, setRegSenha] = useState('')
  const [regSalao, setRegSalao] = useState('')
  const [regSlug, setRegSlug] = useState('')

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, nextTab: 'login' | 'register') => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const destination = event.key === 'Home' ? 'login' : event.key === 'End' ? 'register' : nextTab
    setTab(destination)
    document.getElementById(destination === 'login' ? 'tab-login' : 'tab-register')?.focus()
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    if (!loginEmail || !loginSenha) { setErro('Preencha email e senha'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, senha: loginSenha }),
      })
      const data = await res.json()
      if (res.ok) {
        if (posthogEnabled) {
          posthog.identify(data.id, {
            email: data.email,
            name: data.nome,
            role: data.papel,
          })
          posthog.capture('user_logged_in', { role: data.papel })
        }
        // Redireciona por papel: gestor -> /, profissional -> /profissional
        const destino = data.papel === 'profissional' ? '/profissional' : '/'
        window.location.href = destino
        return
      } else {
        setErro(data.erro || 'Erro ao entrar')
        setLoading(false)
      }
    } catch {
      setErro('Erro de conexao')
      setLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    setSucesso('')
    if (!regNome || !regEmail || !regSenha || !regSalao || !regSlug) {
      setErro('Preencha todos os campos'); return
    }
    if (regSenha.length < 6) { setErro('Senha deve ter pelo menos 6 caracteres'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: regNome, email: regEmail, senha: regSenha, nomeSalao: regSalao, slug: regSlug }),
      })
      const data = await res.json()
      if (res.ok) {
        if (posthogEnabled) {
          posthog.identify(data.id, {
            email: data.email,
            name: data.nome,
            role: data.papel,
          })
          posthog.capture('account_registered', { role: data.papel })
        }
        setSucesso('Conta criada com sucesso! Faca login para comecar.')
        // Limpa form e volta pra aba de login apos 2s
        setRegNome(''); setRegEmail(''); setRegSenha(''); setRegSalao(''); setRegSlug('')
        setTimeout(() => {
          setTab('login')
          setSucesso('')
        }, 2000)
      } else {
        setErro(data.erro || 'Erro ao criar conta')
      }
    } catch {
      setErro('Erro de conexao')
    } finally {
      setLoading(false)
    }
  }

  const inputClass = 'w-full px-4 py-3 rounded-2xl bg-white/80 ring-1 ring-inset ring-ink/10 text-ink text-base md:text-body-sm outline-none focus:ring-2 focus:ring-purple/40 transition-all placeholder:text-ink-3'

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4">
      {/* Logo */}
      <div className="mb-8 flex flex-col items-center">
        <img
          src="/brand/fechou-logo-transparent.png"
          alt="Fechou"
          className="w-16 h-16 object-contain mb-3 drop-shadow-sm"
        />
        <h1 className="text-title font-semibold tracking-[-0.02em] text-ink">Fechou</h1>
        <p className="text-body-sm text-ink-3 mt-1">Gestão de salão de beleza</p>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm bg-tile/90 rounded-3xl shadow-lift ring-1 ring-inset ring-ink/7 overflow-hidden">
        {/* Tabs */}
        <div className="flex" role="tablist" aria-label="Acesso à conta">
          <button
            id="tab-login"
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            aria-controls="panel-login"
            tabIndex={tab === 'login' ? 0 : -1}
            onKeyDown={event => handleTabKeyDown(event, 'register')}
            onClick={() => { setTab('login'); setErro(''); setSucesso('') }}
            className={`flex-1 py-3.5 text-body-sm font-semibold transition-all ${
              tab === 'login' ? 'text-ink border-b-2 border-action' : 'text-ink-3 hover:text-ink-2'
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
            onClick={() => { setTab('register'); setErro(''); setSucesso('') }}
            className={`flex-1 py-3.5 text-body-sm font-semibold transition-all ${
              tab === 'register' ? 'text-ink border-b-2 border-action' : 'text-ink-3 hover:text-ink-2'
            }`}
          >
            Criar Conta
          </button>
        </div>

        {/* Forms */}
        <div className="p-5">
          {erro && (
            <div id="auth-error" role="alert" aria-live="assertive" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm">
              {erro}
            </div>
          )}

          {sucesso && (
            <div role="status" aria-live="polite" className="mb-4 p-3 rounded-xl bg-green-50 border border-green-100 text-green-700 text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
              {sucesso}
            </div>
          )}

          <section id="panel-login" role="tabpanel" aria-labelledby="tab-login" tabIndex={0} hidden={tab !== 'login'}>
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label htmlFor="login-email" className="text-meta font-medium text-ink-2 mb-1.5 block">Email</label>
                <input
                  id="login-email"
                  type="email"
                  value={loginEmail}
                  onChange={e => { setLoginEmail(e.target.value); setErro('') }}
                  placeholder="seu@email.com"
                  className={inputClass}
                  autoComplete="email"
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="login-password" className="text-meta font-medium text-ink-2 mb-1.5 block">Senha</label>
                <input
                  id="login-password"
                  type="password"
                  value={loginSenha}
                  onChange={e => { setLoginSenha(e.target.value); setErro('') }}
                  placeholder="Sua senha"
                  className={inputClass}
                  autoComplete="current-password"
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-action text-white font-semibold text-body-sm hover:bg-action-h transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Entrar'}
              </button>
            </form>
          </section>
          <section id="panel-register" role="tabpanel" aria-labelledby="tab-register" tabIndex={0} hidden={tab !== 'register'}>
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label htmlFor="register-name" className="text-meta font-medium text-ink-2 mb-1.5 block">Seu Nome</label>
                <input
                  id="register-name"
                  type="text"
                  value={regNome}
                  onChange={e => { setRegNome(e.target.value); setErro('') }}
                  placeholder="Maria Silva"
                  className={inputClass}
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="register-email" className="text-meta font-medium text-ink-2 mb-1.5 block">Email</label>
                <input
                  id="register-email"
                  type="email"
                  value={regEmail}
                  onChange={e => { setRegEmail(e.target.value); setErro('') }}
                  placeholder="seu@email.com"
                  className={inputClass}
                  autoComplete="email"
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="register-password" className="text-meta font-medium text-ink-2 mb-1.5 block">Senha</label>
                <input
                  id="register-password"
                  type="password"
                  value={regSenha}
                  onChange={e => { setRegSenha(e.target.value); setErro('') }}
                  placeholder="Minimo 6 caracteres"
                  className={inputClass}
                  autoComplete="new-password"
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <div className="pt-1 border-t border-ink/7">
              <p className="text-meta text-ink-3 mb-2">Dados do salao</p>
              </div>
              <div>
                <label htmlFor="register-salon" className="text-meta font-medium text-ink-2 mb-1.5 block">Nome do Salao</label>
                <input
                  id="register-salon"
                  type="text"
                  value={regSalao}
                  onChange={e => { setRegSalao(e.target.value); setRegSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')) }}
                  placeholder="Studio da Ana"
                  className={inputClass}
                  aria-invalid={erro ? true : undefined}
                  aria-describedby={erro ? 'auth-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="register-slug" className="text-meta font-medium text-ink-2 mb-1.5 block">Link do Salao</label>
                <div className="flex items-center gap-1">
                  <span className="text-meta text-ink-3 shrink-0">fechou.app/</span>
                  <input
                    id="register-slug"
                    type="text"
                    value={regSlug}
                    onChange={e => setRegSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''))}
                    placeholder="studio-da-ana"
                    className={inputClass}
                    aria-invalid={erro ? true : undefined}
                    aria-describedby={erro ? 'auth-error' : undefined}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-action text-white font-semibold text-body-sm hover:bg-action-h transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Criar minha conta'}
              </button>
            </form>
          </section>
        </div>
      </div>

          </div>
  )
}
