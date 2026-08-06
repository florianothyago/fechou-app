'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, Sparkles, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'

function AceitarConviteContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const token = searchParams.get('token') || ''
  const emailParam = searchParams.get('email') || ''

  const [email, setEmail] = useState(emailParam)
  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [validandoConvite, setValidandoConvite] = useState(Boolean(token))
  const [convite, setConvite] = useState<{ profissionalNome: string; salonNome: string } | null>(null)

  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(() => token ? '' : 'Link de convite invalido: token ausente.')
  const [sucesso, setSucesso] = useState(false)

  useEffect(() => {
    if (!token) return

    let ativo = true
    fetch(`/api/auth/aceitar-convite?token=${encodeURIComponent(token)}`)
      .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.erro || 'Convite invalido ou expirado.')
        if (!ativo) return
        setEmail(data.email || '')
        setConvite({ profissionalNome: data.profissionalNome, salonNome: data.salonNome })
      })
      .catch(err => {
        if (ativo) setErro(err instanceof Error ? err.message : 'Convite invalido ou expirado.')
      })
      .finally(() => {
        if (ativo) setValidandoConvite(false)
      })

    return () => { ativo = false }
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')

    if (!senha) {
      setErro('Por favor, informe sua nova senha.')
      return
    }

    if (senha.length < 6) {
      setErro('A senha deve ter pelo menos 6 caracteres.')
      return
    }

    if (senha !== confirmarSenha) {
      setErro('As senhas nao coincidem. Verifique e tente novamente.')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/auth/aceitar-convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token || undefined,
          senha,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.erro || 'Nao foi possivel definir sua senha.')
      }

      setSucesso(true)

      // Redireciona para o portal profissional após 1.5s
      setTimeout(() => {
        router.push(data.redirect || '/profissional')
      }, 1500)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao processar convite.')
    } finally {
      setLoading(false)
    }
  }

  const requisitosAtendidos = senha.length >= 6

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        {/* Badge do App */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#907AD6]/10 text-[#907AD6] text-xs font-bold mb-4 border border-[#907AD6]/20">
          <Sparkles className="h-3.5 w-3.5" /> Fechou &bull; Onboarding de Profissional
        </div>

        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
          Bem-vinda ao Fechou!
        </h1>
        <p className="mt-2 text-sm text-gray-600 max-w-xs mx-auto">
          Defina sua senha de acesso para gerenciar seus atendimentos e comissões.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-xl rounded-3xl border border-gray-100 sm:px-10 space-y-6">
          {sucesso ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="text-lg font-bold text-gray-900">Senha definida com sucesso!</h2>
              <p className="text-xs text-gray-500">
                Sua conta foi ativada. Redirecionando para o portal da profissional...
              </p>
              <div className="pt-2">
                <Loader2 className="h-5 w-5 animate-spin text-[#907AD6] mx-auto" />
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {convite && (
                <div className="rounded-xl border border-[#907AD6]/20 bg-[#907AD6]/5 px-4 py-3 text-xs text-gray-700">
                  Convite para <strong>{convite.profissionalNome}</strong> no salão <strong>{convite.salonNome}</strong>.
                </div>
              )}
              {/* E-mail (caso tenha vindo ou editável) */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  E-mail de Acesso
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  disabled={validandoConvite || Boolean(emailParam)}
                  className={`w-full px-4 py-3 text-sm rounded-xl border ${
                    emailParam ? 'bg-gray-50 text-gray-500 border-gray-200' : 'bg-white text-gray-900 border-gray-200 focus:border-[#907AD6]'
                  } outline-none transition-colors`}
                />
              </div>

              {/* Nova Senha */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Nova Senha *
                </label>
                <div className="relative">
                  <input
                    type={mostrarSenha ? 'text' : 'password'}
                    value={senha}
                    onChange={e => setSenha(e.target.value)}
                    placeholder="Sua senha secreta"
                    className="w-full pl-4 pr-10 py-3 text-sm rounded-xl border border-gray-200 bg-white text-gray-900 outline-none focus:border-[#907AD6] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha(!mostrarSenha)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirmar Senha */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Confirmar Nova Senha *
                </label>
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={confirmarSenha}
                  onChange={e => setConfirmarSenha(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 bg-white text-gray-900 outline-none focus:border-[#907AD6] transition-colors"
                />
              </div>

              {/* Requisitos de senha */}
              <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <ShieldCheck className={`h-4 w-4 shrink-0 ${requisitosAtendidos ? 'text-green-600' : 'text-gray-400'}`} />
                <span>A senha deve possuir no mínimo <strong className="text-gray-800">6 caracteres</strong>.</span>
              </div>

              {erro && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-600">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
                  <span>{erro}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={validandoConvite || loading || !senha || !confirmarSenha || Boolean(erro && !convite)}
                className="w-full py-3.5 bg-[#907AD6] hover:bg-[#7D6AC2] text-white rounded-2xl font-bold text-sm disabled:opacity-50 border-0 shadow-sm transition-all"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando senha...
                  </span>
                ) : (
                  'Definir Senha e Acessar Portal'
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AceitarConvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#907AD6]" />
      </div>
    }>
      <AceitarConviteContent />
    </Suspense>
  )
}
