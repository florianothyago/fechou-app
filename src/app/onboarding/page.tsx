'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Users, Scissors, PartyPopper, Loader2, Check, ArrowRight } from 'lucide-react'

type Step = 1 | 2 | 3

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>(1)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // Step 1 - Profissional
  const [profNome, setProfNome] = useState('')
  const [profTipo, setProfTipo] = useState<'comissionada' | 'sublocada'>('comissionada')
  const [profAluguel, setProfAluguel] = useState('')

  // Step 2 - Servico
  const [servNome, setServNome] = useState('')
  const [servPreco, setServPreco] = useState('')
  const [servDuracao, setServDuracao] = useState('60')

  // Verifica se onboarding já foi concluído
  useEffect(() => {
    fetch('/api/onboarding/status')
      .then(r => r.json())
      .then(data => {
        if (data.completo) {
          router.replace('/')
          return
        }
        // Se já tem profissional mas não serviço, pula pro step 2
        if (data.profissionais > 0 && data.servicos === 0) {
          setStep(2)
        }
        // Se já tem profissional e serviço mas falta régua, completa direto
        if (data.profissionais > 0 && data.servicos > 0 && data.reguas === 0) {
          // Cria régua padrão para o primeiro serviço
          criarReguaPadrao()
          return
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const criarReguaPadrao = async () => {
    try {
      const res = await fetch('/api/servicos')
      const servicos = await res.json()
      if (servicos.length > 0) {
        await fetch('/api/reguas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tipo: 'servico',
            tipoId: servicos[0].id,
            nome: 'Padrao',
            percentualA: 20,
            percentualB: 20,
            percentualC: 60,
          }),
        })
      }
      router.replace('/')
    } catch {
      router.replace('/')
    }
  }

  // Step 1: Salvar profissional
  const salvarProfissional = async () => {
    if (!profNome.trim()) { setErro('Informe o nome do profissional'); return }
    setErro('')
    setSalvando(true)
    try {
      const res = await fetch('/api/profissionais', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: profNome.trim(),
          tipoVinculo: profTipo,
          aluguelMensal: profTipo === 'sublocada' ? (parseFloat(profAluguel) || 0) : 0,
        }),
      })
      if (res.ok) {
        setStep(2)
      } else {
        const d = await res.json()
        setErro(d.erro || 'Erro ao salvar')
      }
    } catch {
      setErro('Erro de conexao')
    } finally {
      setSalvando(false)
    }
  }

  // Step 2: Salvar serviço + régua padrão
  const salvarServico = async () => {
    const errors: string[] = []
    if (!servNome.trim()) errors.push('Informe o nome do servico')
    if (!servPreco || parseFloat(servPreco) <= 0) errors.push('Informe um preco valido')
    if (!servDuracao || parseInt(servDuracao) <= 0) errors.push('Informe a duracao')
    if (errors.length > 0) { setErro(errors[0]); return }
    setErro('')
    setSalvando(true)
    try {
      const res = await fetch('/api/servicos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: servNome.trim(),
          precoBase: parseFloat(servPreco),
          duracaoMinutos: parseInt(servDuracao),
        }),
      })
      if (!res.ok) {
        const d = await res.json()
        setErro(d.erro || 'Erro ao salvar')
        setSalvando(false)
        return
      }
      const servico = await res.json()
      // Cria régua de comissão padrão
      await fetch('/api/reguas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'servico',
          tipoId: servico.id,
          nome: 'Padrao',
          percentualA: 20,
          percentualB: 20,
          percentualC: 60,
        }),
      })
      setStep(3)
    } catch {
      setErro('Erro de conexao')
    } finally {
      setSalvando(false)
    }
  }

  const inputClass = 'w-full px-4 py-3 rounded-2xl border border-gray-200 bg-white text-gray-900 text-sm outline-none focus:border-[#F28482] focus:ring-2 focus:ring-[#F28482]/20 transition-all placeholder:text-gray-300'

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#F28482]" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col">
      {/* Header */}
      <div className="px-5 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F28482] to-[#B5838D] flex items-center justify-center">
            <Scissors className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Fechou</span>
        </div>
        {/* Stepper */}
        <div className="flex items-center gap-2">
          {[1, 2, 3].map(s => (
            <div key={s} className="flex-1 h-1.5 rounded-full transition-colors duration-300"
              style={{ backgroundColor: s <= step ? '#F28482' : '#E5E7EB' }}
            />
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Passo {step} de 3
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 px-5 pb-8 flex flex-col">
        {step === 1 && (
          <div className="flex-1 flex flex-col">
            {/* Illustration */}
            <div className="flex flex-col items-center py-8">
              <div className="w-20 h-20 rounded-3xl bg-[#F28482]/10 flex items-center justify-center mb-4">
                <Users className="h-10 w-10 text-[#F28482]" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Cadastre seu primeiro profissional</h2>
              <p className="text-sm text-gray-400 text-center max-w-[280px]">
                Adicione quem vai realizar os atendimentos no seu salao
              </p>
            </div>

            <div className="space-y-3 mt-auto">
              {erro && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
                  {erro}
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome do profissional</label>
                <input
                  type="text"
                  value={profNome}
                  onChange={e => { setProfNome(e.target.value); setErro('') }}
                  placeholder="Ex: Ana Silva"
                  className={inputClass}
                  autoFocus
                  onKeyDown={e => e.key === 'Enter' && salvarProfissional()}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-2 block">Tipo de vinculo</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setProfTipo('comissionada')}
                    className={`py-3 px-3 rounded-2xl border-2 text-sm font-medium transition-all text-left ${
                      profTipo === 'comissionada'
                        ? 'border-[#F28482] bg-[#F28482]/5 text-[#F28482]'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold">Comissionada</div>
                    <div className="text-xs mt-0.5 opacity-70">Recebe por comissao</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfTipo('sublocada')}
                    className={`py-3 px-3 rounded-2xl border-2 text-sm font-medium transition-all text-left ${
                      profTipo === 'sublocada'
                        ? 'border-[#F28482] bg-[#F28482]/5 text-[#F28482]'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <div className="font-semibold">Sublocada</div>
                    <div className="text-xs mt-0.5 opacity-70">Paga aluguel fixo</div>
                  </button>
                </div>
              </div>
              {profTipo === 'sublocada' && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Aluguel mensal (R$)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={profAluguel}
                    onChange={e => setProfAluguel(e.target.value)}
                    placeholder="Ex: 500"
                    className={inputClass}
                  />
                </div>
              )}
              <button
                onClick={salvarProfissional}
                disabled={salvando || !profNome.trim()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-40 flex items-center justify-center gap-2 mt-2"
              >
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  <>Continuar <ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex-1 flex flex-col">
            <div className="flex flex-col items-center py-8">
              <div className="w-20 h-20 rounded-3xl bg-[#F28482]/10 flex items-center justify-center mb-4">
                <Scissors className="h-10 w-10 text-[#F28482]" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Cadastre seu primeiro servico</h2>
              <p className="text-sm text-gray-400 text-center max-w-[280px]">
                Defina o que seu salao oferece e o valor padrao
              </p>
            </div>

            <div className="space-y-3 mt-auto">
              {erro && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
                  {erro}
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome do servico</label>
                <input
                  type="text"
                  value={servNome}
                  onChange={e => { setServNome(e.target.value); setErro('') }}
                  placeholder="Ex: Corte feminino"
                  className={inputClass}
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Preco (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={servPreco}
                    onChange={e => { setServPreco(e.target.value); setErro('') }}
                    placeholder="Ex: 80"
                    className={inputClass}
                    onKeyDown={e => e.key === 'Enter' && salvarServico()}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Duracao (min)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={servDuracao}
                    onChange={e => { setServDuracao(e.target.value); setErro('') }}
                    placeholder="60"
                    className={inputClass}
                    onKeyDown={e => e.key === 'Enter' && salvarServico()}
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F28482]/5 border border-[#F28482]/10">
                <p className="text-xs text-gray-500">
                  <span className="font-semibold text-gray-700">Dica:</span> Voce pode adicionar mais servicos, profissionais e regras de comissao depois nas Configuracoes.
                </p>
              </div>
              <button
                onClick={salvarServico}
                disabled={salvando || !servNome.trim() || !servPreco}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-40 flex items-center justify-center gap-2 mt-2"
              >
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  <>Finalizar cadastro <ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex-1 flex flex-col items-center justify-center py-12">
            <div className="w-24 h-24 rounded-3xl bg-green-50 flex items-center justify-center mb-6">
              <PartyPopper className="h-12 w-12 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Tudo pronto!</h2>
            <p className="text-sm text-gray-400 text-center max-w-[300px] mb-2">
              Seu salao esta configurado e pronto para receber agendamentos. Vamos comecar?
            </p>
            <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-8">
              <Check className="h-3.5 w-3.5 text-green-500" />
              Profissional cadastrado
              <Check className="h-3.5 w-3.5 text-green-500 ml-2" />
              Servico cadastrado
              <Check className="h-3.5 w-3.5 text-green-500 ml-2" />
              Comissao configurada
            </div>
            <button
              onClick={() => router.push('/')}
              className="w-full max-w-[280px] py-3.5 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
              Ir para o painel <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}