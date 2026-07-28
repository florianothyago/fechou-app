'use client'

import { useState } from 'react'
import { Loader2, Scissors, CheckCircle2 } from 'lucide-react'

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

  const inputClass = 'w-full px-4 py-3 rounded-2xl border border-gray-200 bg-white text-gray-900 text-base md:text-sm outline-none focus:border-[#F28482] focus:ring-2 focus:ring-[#F28482]/20 transition-all placeholder:text-gray-300'

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center px-4">
      {/* Logo */}
      <div className="mb-8 flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F28482] to-[#B5838D] flex items-center justify-center mb-3 shadow-lg">
          <Scissors className="h-8 w-8 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Fechou</h1>
        <p className="text-sm text-gray-400 mt-1">Gestao de salao de beleza</p>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Tabs */}
        <div className="flex">
          <button
            onClick={() => { setTab('login'); setErro(''); setSucesso('') }}
            className={`flex-1 py-3.5 text-sm font-semibold transition-all ${
              tab === 'login' ? 'text-[#F28482] border-b-2 border-[#F28482]' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Entrar
          </button>
          <button
            onClick={() => { setTab('register'); setErro(''); setSucesso('') }}
            className={`flex-1 py-3.5 text-sm font-semibold transition-all ${
              tab === 'register' ? 'text-[#F28482] border-b-2 border-[#F28482]' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Criar Conta
          </button>
        </div>

        {/* Forms */}
        <div className="p-5">
          {erro && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
              {erro}
            </div>
          )}

          {sucesso && (
            <div className="mb-4 p-3 rounded-xl bg-green-50 border border-green-100 text-green-700 text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
              {sucesso}
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={e => { setLoginEmail(e.target.value); setErro('') }}
                  placeholder="seu@email.com"
                  className={inputClass}
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Senha</label>
                <input
                  type="password"
                  value={loginSenha}
                  onChange={e => { setLoginSenha(e.target.value); setErro('') }}
                  placeholder="Sua senha"
                  className={inputClass}
                  autoComplete="current-password"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Entrar'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Seu Nome</label>
                <input
                  type="text"
                  value={regNome}
                  onChange={e => { setRegNome(e.target.value); setErro('') }}
                  placeholder="Maria Silva"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Email</label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={e => { setRegEmail(e.target.value); setErro('') }}
                  placeholder="seu@email.com"
                  className={inputClass}
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Senha</label>
                <input
                  type="password"
                  value={regSenha}
                  onChange={e => { setRegSenha(e.target.value); setErro('') }}
                  placeholder="Minimo 6 caracteres"
                  className={inputClass}
                  autoComplete="new-password"
                />
              </div>
              <div className="pt-1 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-2">Dados do salao</p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome do Salao</label>
                <input
                  type="text"
                  value={regSalao}
                  onChange={e => { setRegSalao(e.target.value); setRegSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')) }}
                  placeholder="Studio da Ana"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Link do Salao</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-gray-400 shrink-0">fechou.app/</span>
                  <input
                    type="text"
                    value={regSlug}
                    onChange={e => setRegSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''))}
                    placeholder="studio-da-ana"
                    className={inputClass}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Criar minha conta'}
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="text-xs text-gray-300 mt-8">Fechou v1.0 MVP</p>
    </div>
  )
}