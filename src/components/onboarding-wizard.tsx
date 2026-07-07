'use client'

import { useState } from 'react'
import { Check, Loader2, Scissors, Users, Sparkles, AlertCircle } from 'lucide-react'

interface Step {
  title: string
  description: string
  icon: React.ReactNode
}

const STEPS: Step[] = [
  { title: 'Profissional', description: 'Cadastre quem vai atender', icon: <Users className="h-5 w-5" /> },
  { title: 'Servico', description: 'Cadastre o que oferece', icon: <Scissors className="h-5 w-5" /> },
  { title: 'Comissao', description: 'Defina como dividir', icon: <Sparkles className="h-5 w-5" /> },
]

export function OnboardingWizard({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Step 0: Profissional
  const [profNome, setProfNome] = useState('')
  const [profTipo, setProfTipo] = useState('comissionada')

  // Step 1: Servico
  const [servNome, setServNome] = useState('')
  const [servPreco, setServPreco] = useState('')
  const [servDuracao, setServDuracao] = useState('60')
  const [servicoId, setServicoId] = useState('')

  // Step 2: Comissao
  const [reguaNome, setReguaNome] = useState('Padrao')
  const [pctA, setPctA] = useState('20')
  const [pctB, setPctB] = useState('20')
  const [pctC, setPctC] = useState('60')

  const inputClass = 'w-full px-4 py-3 rounded-2xl border border-gray-200 bg-white text-gray-900 text-sm outline-none focus:border-[#F28482] focus:ring-2 focus:ring-[#F28482]/20 transition-all placeholder:text-gray-300'

  const handleNext = async () => {
    setError('')

    if (step === 0) {
      if (!profNome.trim()) return
      setLoading(true)
      try {
        const res = await fetch('/api/profissionais', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome: profNome.trim(), tipoVinculo: profTipo }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.erro || 'Erro ao cadastrar profissional')
          setLoading(false)
          return
        }
        setLoading(false)
        setStep(1)
      } catch {
        setError('Erro de conexao. Tente novamente.')
        setLoading(false)
      }
    } else if (step === 1) {
      if (!servNome.trim() || !servPreco || Number(servPreco) <= 0) return
      setLoading(true)
      try {
        const res = await fetch('/api/servicos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nome: servNome.trim(),
            precoBase: Number(servPreco),
            duracaoMinutos: Number(servDuracao) || 60,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.erro || 'Erro ao cadastrar servico')
          setLoading(false)
          return
        }
        if (data.id) setServicoId(data.id)
        setLoading(false)
        setStep(2)
      } catch {
        setError('Erro de conexao. Tente novamente.')
        setLoading(false)
      }
    } else if (step === 2) {
      const a = Number(pctA), b = Number(pctB), c = Number(pctC)
      if (a + b + c !== 100) {
        setError('A soma dos percentuais deve ser 100%')
        return
      }
      if (!servicoId) {
        // Sem servicoId, pula a regua
        onComplete()
        return
      }
      setLoading(true)
      try {
        const res = await fetch('/api/reguas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tipo: 'servico',
            tipoId: servicoId,
            nome: reguaNome.trim() || 'Padrao',
            percentualA: a,
            percentualB: b,
            percentualC: c,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.erro || 'Erro ao criar regua de comissao')
          setLoading(false)
          return
        }
        setLoading(false)
        onComplete()
      } catch {
        setError('Erro de conexao. Tente novamente.')
        setLoading(false)
      }
    }
  }

  const canProceed = () => {
    if (step === 0) return profNome.trim().length > 0
    if (step === 1) return servNome.trim().length > 0 && Number(servPreco) > 0
    if (step === 2) return Number(pctA) + Number(pctB) + Number(pctC) === 100
    return false
  }

  const isLast = step === STEPS.length - 1

  return (
    <div className="fixed inset-0 z-[100] bg-[#FAF9F6] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                i < step ? 'bg-green-500 text-white' : i === step ? 'bg-[#F28482] text-white' : 'bg-gray-200 text-gray-400'
              }`}>
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div className={`w-8 h-0.5 ${i < step ? 'bg-green-500' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[#F28482]/10 flex items-center justify-center text-[#F28482]">
              {STEPS[step].icon}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{STEPS[step].title}</h2>
              <p className="text-xs text-gray-400">{STEPS[step].description}</p>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-4 flex items-center gap-2 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Step 0: Profissional */}
          {step === 0 && (
            <div className="mt-5 space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome do profissional</label>
                <input
                  value={profNome}
                  onChange={e => setProfNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && canProceed() && handleNext()}
                  placeholder="Ex: Maria Silva"
                  className={inputClass}
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Tipo de vinculo</label>
                <select value={profTipo} onChange={e => setProfTipo(e.target.value)} className={inputClass}>
                  <option value="comissionada">Comissionada</option>
                  <option value="sublocada">Sublocada (paga aluguel)</option>
                </select>
              </div>
              {profTipo === 'sublocada' && (
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Aluguel mensal (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    step="0.01"
                    placeholder="0.00"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Opcional. Se preenchido, a profissional fica com 100% do servico.</p>
                </div>
              )}
            </div>
          )}

          {/* Step 1: Servico */}
          {step === 1 && (
            <div className="mt-5 space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome do servico</label>
                <input
                  value={servNome}
                  onChange={e => setServNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && canProceed() && handleNext()}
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
                    step="0.01"
                    value={servPreco}
                    onChange={e => setServPreco(e.target.value)}
                    placeholder="50.00"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Duracao (min)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={servDuracao}
                    onChange={e => setServDuracao(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Comissao */}
          {step === 2 && (
            <div className="mt-5 space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Nome da regua</label>
                <input
                  value={reguaNome}
                  onChange={e => setReguaNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && canProceed() && handleNext()}
                  className={inputClass}
                />
              </div>
              <p className="text-xs text-gray-400">A soma dos 3 percentuais deve ser 100%</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Salao (%)</label>
                  <input type="text" inputMode="numeric" value={pctA} onChange={e => setPctA(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Produto (%)</label>
                  <input type="text" inputMode="numeric" value={pctB} onChange={e => setPctB(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1.5 block">Execucao (%)</label>
                  <input type="text" inputMode="numeric" value={pctC} onChange={e => setPctC(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className={`text-center text-xs font-medium p-2 rounded-xl ${
                Number(pctA) + Number(pctB) + Number(pctC) === 100 ? 'text-green-600 bg-green-50' : 'text-red-500 bg-red-50'
              }`}>
                Total: {Number(pctA) + Number(pctB) + Number(pctC)}%
              </div>
              <p className="text-[11px] text-gray-400">
                Salao = fatia que fica com o salao. Produto + Execucao = fatia do profissional.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 flex gap-3">
            {step > 0 && (
              <button
                onClick={() => { setStep(s => s - 1); setError('') }}
                className="flex-1 py-3 rounded-2xl border border-gray-200 text-gray-600 font-semibold text-sm hover:bg-gray-50 transition-colors"
              >
                Voltar
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={!canProceed() || loading}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[#F28482] to-[#B5838D] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : isLast ? 'Finalizar' : 'Proximo'}
            </button>
          </div>
        </div>

        <button
          onClick={onComplete}
          className="mt-4 w-full text-center text-xs text-gray-400 hover:text-gray-600 transition-colors"
        >
          Pular onboarding
        </button>
      </div>
    </div>
  )
}