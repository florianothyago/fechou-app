'use client'

import { useEffect, useState, useMemo, useRef, Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import {
  ChevronLeft, ChevronRight, Check, Loader2,
  Clock, User, Scissors, Sparkles, Phone, Star
} from 'lucide-react'
import { Button } from '@/components/ui/button'

// --- Types ---
interface ProfissionalPublico { id: string; nome: string }
interface UpsellPublico { id: string; nome: string; preco: number; duracaoMinutos: number }
interface ServicoPublico {
  id: string; nome: string; precoBase: number; duracaoMinutos: number
  upsells: UpsellPublico[]
}
interface SalonData {
  nome: string; slug: string; horaAbertura: number; horaFechamento: number
  profissionais: ProfissionalPublico[]; servicos: ServicoPublico[]
}

type Step = 1 | 2 | 3

function fmt(v: number) { return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function minutosParaHora(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab']
const MESES = ['Janeiro','Fevereiro','Marco','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

function diasNoMes(ano: number, mes: number) {
  const primeiro = new Date(ano, mes, 1).getDay()
  const total = new Date(ano, mes + 1, 0).getDate()
  const dias: (number | null)[] = []
  for (let i = 0; i < primeiro; i++) dias.push(null)
  for (let d = 1; d <= total; d++) dias.push(d)
  return dias
}

function AgendarPublicoContent() {
  const params = useParams()
  const searchParams = useSearchParams()
  const slug = params.slug as string
  const urlProfissionalId = searchParams.get('profissional')

  // Data
  const [salon, setSalon] = useState<SalonData | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  // Step
  const [step, setStep] = useState<Step>(1)

  // Step 1: Profissional
  const [profissionalId, setProfissionalId] = useState('')
  const [isLinkPessoal, setIsLinkPessoal] = useState(false)

  // Step 2: Serviço + Upsells + Data/Hora
  const [servicoId, setServicoId] = useState('')
  const [upsellIds, setUpsellIds] = useState<string[]>([])
  const [slotsDisponiveis, setSlotsDisponiveis] = useState<string[]>([])

  // Calendário
  const hoje = new Date()
  const [ano, setAno] = useState(hoje.getFullYear())
  const [mes, setMes] = useState(hoje.getMonth())
  const [diaSel, setDiaSel] = useState(hoje.getDate())
  const [horaSel, setHoraSel] = useState('')

  // Step 3: Cliente
  const [clienteNome, setClienteNome] = useState('')
  const [clienteTelefone, setClienteTelefone] = useState('')
  const [criando, setCriando] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erroMsg, setErroMsg] = useState('')

  // Fetch salão
  useEffect(() => {
    fetch(`/api/agendar/${slug}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || data.erro) {
          setErro('Salao nao encontrado')
        } else {
          setSalon(data)
          // Se tiver parâmetro ?profissional=[id], pre-seleciona e vai direto para Step 2
          if (urlProfissionalId && data.profissionais.some((p: ProfissionalPublico) => p.id === urlProfissionalId)) {
            setProfissionalId(urlProfissionalId)
            setIsLinkPessoal(true)
            setStep(2)
          } else if (data.profissionais.length === 1) {
            setProfissionalId(data.profissionais[0].id)
          }
        }
      })
      .catch(() => setErro('Erro ao carregar'))
      .finally(() => setLoading(false))
  }, [slug, urlProfissionalId])

  const dataSelStr = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(diaSel).padStart(2, '0')}`

  // Fetch disponibilidade
  useEffect(() => {
    if (step < 2 || !profissionalId || !servicoId || !dataSelStr) return
    const servico = salon?.servicos.find(s => s.id === servicoId)
    if (!servico) return
    const upsellMin = upsellIds.reduce((acc, id) => {
      const u = servico.upsells.find(u2 => u2.id === id)
      return acc + (u?.duracaoMinutos ?? 0)
    }, 0)
    const duracao = servico.duracaoMinutos + upsellMin

    const query = new URLSearchParams({ slug, profissionalId, data: dataSelStr, duracaoServico: String(duracao) })
    fetch(`/api/agenda/disponibilidade?${query}`)
      .then(r => r.ok ? r.json() : { slots: [] })
      .then(data => {
        setHoraSel('')
        setSlotsDisponiveis(data.slots ?? [])
      })
      .catch(() => setSlotsDisponiveis([]))
  }, [step, profissionalId, servicoId, dataSelStr, upsellIds, salon, slug])

  const servicoSel = salon?.servicos.find(s => s.id === servicoId)
  const profissionalSel = salon?.profissionais.find(p => p.id === profissionalId)

  const upsellTotal = useMemo(() => {
    if (!servicoSel) return { preco: 0, minutos: 0 }
    return upsellIds.reduce((acc, id) => {
      const u = servicoSel.upsells.find(u2 => u2.id === id)
      return { preco: acc.preco + (u?.preco ?? 0), minutos: acc.minutos + (u?.duracaoMinutos ?? 0) }
    }, { preco: 0, minutos: 0 })
  }, [upsellIds, servicoSel])

  const duracaoTotal = (servicoSel?.duracaoMinutos ?? 0) + upsellTotal.minutos
  const horaFim = horaSel ? minutosParaHora(
    (parseInt(horaSel.split(':')[0]) * 60 + parseInt(horaSel.split(':')[1]) + duracaoTotal)
  ) : ''

  const podeIrParaStep3 = profissionalId && servicoId && horaSel

  const navMes = (delta: number) => {
    let m = mes + delta, a = ano
    if (m > 11) { m = 0; a++ }
    if (m < 0) { m = 11; a-- }
    setMes(m); setAno(a); setDiaSel(1)
  }

  const isHoje = ano === hoje.getFullYear() && mes === hoje.getMonth() && diaSel === hoje.getDate()

  const bookingKey=useRef<string | null>(null)
  const confirmar = async () => {
    if (!clienteNome.trim() || !profissionalId || !servicoId || !horaSel) return
    setCriando(true)
    setErroMsg('')
    try {
      const dataHora = `${dataSelStr}T${horaSel}:00`
      const res = await fetch(`/api/agendar/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': bookingKey.current ?? (bookingKey.current=crypto.randomUUID()) },
        body: JSON.stringify({
          profissionalId, servicoId, dataHora,
          clienteNome: clienteNome.trim(),
          clienteTelefone: clienteTelefone.trim(),
          upsellIds: upsellIds.length > 0 ? upsellIds : undefined,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setSucesso(true)
      } else {
        setErroMsg(data.erro || 'Erro ao agendar')
      }
    } catch {
      setErroMsg('Erro de conexao')
    } finally {
      setCriando(false)
    }
  }

  // Slots to show based on salon hours
  const todosSlots = useMemo(() => {
    if (!salon) return []
    const slots: string[] = []
    for (let m = salon.horaAbertura; m < salon.horaFechamento; m += 30) {
      slots.push(minutosParaHora(m))
    }
    return slots
  }, [salon])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#907AD6]" />
      </div>
    )
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="text-lg font-bold text-gray-900 mb-2">Ops!</p>
          <p className="text-gray-500">{erro}</p>
        </div>
      </div>
    )
  }

  if (sucesso) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="text-center max-w-sm bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <Check className="h-8 w-8 text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Agendamento Confirmado!</h2>
          <p className="text-gray-500 mb-1">{salon?.nome}</p>
          <p className="text-sm text-gray-500 font-medium">
            {diaSel}/{mes + 1}/{ano} as {horaSel} - {horaFim}
          </p>
          <div className="mt-4 p-3 rounded-2xl bg-[#907AD6]/10 text-[#907AD6] text-sm font-semibold">
            {servicoSel?.nome} com {profissionalSel?.nome}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#FAF9F6]/85 backdrop-blur-md border-b" style={{ borderColor: 'rgba(0,0,0,0.06)' }}>
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          {step > 1 ? (
            <button onClick={() => setStep((step - 1) as Step)} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <ChevronLeft className="h-5 w-5 text-gray-600" />
            </button>
          ) : <div className="w-8" />}
          <div className="text-center">
            <h1 className="text-base font-bold text-gray-900">{salon?.nome}</h1>
            {isLinkPessoal && profissionalSel && (
              <p className="text-[11px] font-semibold text-[#907AD6] flex items-center justify-center gap-1">
                <Star className="h-3 w-3 fill-[#907AD6]" /> Agendamento Pessoal com {profissionalSel.nome}
              </p>
            )}
          </div>
          <div className="w-8" />
        </div>
        {/* Progress bar */}
        <div className="flex gap-1 px-4 pb-3">
          {[1, 2, 3].map(s => (
            <div key={s} className={`flex-1 h-1 rounded-full transition-colors ${s <= step ? 'bg-[#907AD6]' : 'bg-gray-200'}`} />
          ))}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-5 space-y-5 pb-8">
        {/* Banner de Destaque para Link Pessoal da Profissional */}
        {profissionalSel && (isLinkPessoal || urlProfissionalId === profissionalSel.id) && (
          <div className="bg-gradient-to-r from-[#907AD6]/15 via-[#B5838D]/15 to-[#F28482]/15 border border-[#907AD6]/30 rounded-2xl p-4 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#907AD6] to-[#B5838D] text-white flex items-center justify-center font-bold text-lg shadow-sm">
                {profissionalSel.nome.charAt(0)}
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#907AD6] bg-white px-2 py-0.5 rounded-full border border-[#907AD6]/20">
                  <Sparkles className="h-3 w-3" /> Link Pessoal
                </span>
                <h3 className="text-sm font-bold text-gray-900 mt-0.5">
                  {profissionalSel.nome}
                </h3>
                <p className="text-xs text-gray-600">Sua profissional selecionada</p>
              </div>
            </div>
            {step === 2 && (
              <button
                onClick={() => setStep(1)}
                className="text-xs font-semibold text-[#907AD6] hover:underline px-3 py-1.5 bg-white rounded-xl border border-[#907AD6]/20 shadow-xs shrink-0"
              >
                Trocar
              </button>
            )}
          </div>
        )}

        {/* STEP 1: Profissional */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#907AD6]" />
              <h2 className="text-sm font-semibold text-gray-700">Escolha o Profissional</h2>
            </div>
            <div className="space-y-2">
              {salon?.profissionais.map(p => {
                const eDestaqueLink = urlProfissionalId === p.id
                return (
                  <button
                    key={p.id}
                    onClick={() => { setProfissionalId(p.id); setStep(2) }}
                    className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left ${
                      profissionalId === p.id
                        ? 'border-[#907AD6] bg-[#907AD6]/5 shadow-xs'
                        : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#907AD6] to-[#B5838D] flex items-center justify-center text-white font-bold text-sm">
                      {p.nome.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                        {p.nome}
                        {eDestaqueLink && (
                          <span className="text-[10px] bg-[#907AD6]/15 text-[#907AD6] px-2 py-0.5 rounded-full font-bold">
                            Link Recomendado
                          </span>
                        )}
                      </span>
                    </div>
                    <Check className={`h-4 w-4 ml-auto ${profissionalId === p.id ? 'text-[#907AD6]' : 'text-transparent'}`} />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* STEP 2: Serviço + Calendário + Horário */}
        {step === 2 && (
          <div className="space-y-5">
            {/* Serviço */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-[#907AD6]" />
                <h2 className="text-sm font-semibold text-gray-700">Servico</h2>
              </div>
              {salon?.servicos.map(s => (
                <button
                  key={s.id}
                  onClick={() => { setServicoId(s.id); setUpsellIds([]) }}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border-2 transition-all text-left ${
                    servicoId === s.id
                      ? 'border-[#907AD6] bg-[#907AD6]/5'
                      : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800">{s.nome}</p>
                    <p className="text-xs text-gray-400">{s.duracaoMinutos}min</p>
                  </div>
                  <span className="text-sm font-bold text-gray-800">{fmt(s.precoBase)}</span>
                </button>
              ))}
            </div>

            {/* Upsells */}
            {servicoSel && servicoSel.upsells.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#F28482]" />
                    <h2 className="text-sm font-semibold text-gray-700">Adicionais</h2>
                  </div>
                  {upsellTotal.preco > 0 && (
                    <span className="text-xs font-medium text-[#907AD6] bg-[#907AD6]/10 px-2 py-0.5 rounded-full">
                      +{upsellTotal.minutos}min &middot; +{fmt(upsellTotal.preco)}
                    </span>
                  )}
                </div>
                {servicoSel.upsells.map(u => (
                  <label
                    key={u.id}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                      upsellIds.includes(u.id)
                        ? 'border-[#907AD6] bg-[#907AD6]/5'
                        : 'border-gray-100 bg-white hover:border-[#907AD6]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={upsellIds.includes(u.id)}
                      onChange={() => setUpsellIds(prev => prev.includes(u.id) ? prev.filter(x => x !== u.id) : [...prev, u.id])}
                      className="rounded accent-[#907AD6]"
                    />
                    <span className="flex-1 text-sm text-gray-700">{u.nome}</span>
                    <span className="text-xs text-gray-400">+{u.duracaoMinutos}min</span>
                    <span className="text-sm font-medium text-gray-800">{fmt(u.preco)}</span>
                  </label>
                ))}
              </div>
            )}

            {/* Calendário */}
            <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <button onClick={() => navMes(-1)} className="p-1 rounded-lg hover:bg-gray-100">
                  <ChevronLeft className="h-5 w-5 text-gray-500" />
                </button>
                <span className="text-sm font-bold text-gray-900">{MESES[mes]} {ano}</span>
                <button onClick={() => navMes(1)} className="p-1 rounded-lg hover:bg-gray-100">
                  <ChevronRight className="h-5 w-5 text-gray-500" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {DIAS.map(d => (
                  <div key={d} className="text-center text-xs font-medium py-1 text-gray-400">{d}</div>
                ))}
                {diasNoMes(ano, mes).map((d, i) => {
                  if (d === null) return <div key={`e-${i}`} />
                  const sel = d === diaSel
                  const hoj = isHoje && d === hoje.getDate()
                  const passado = new Date(ano, mes, d) < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
                  return (
                    <button
                      key={d}
                      onClick={() => !passado && setDiaSel(d)}
                      disabled={passado}
                      className={`relative text-sm py-2.5 rounded-xl transition-all font-medium ${
                        passado ? 'text-gray-300 cursor-default'
                        : sel ? 'bg-[#907AD6] text-white'
                        : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {d}
                      {hoj && !sel && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#F28482]" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Horários */}
            {servicoId && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#907AD6]" />
                  <h2 className="text-sm font-semibold text-gray-700">Horarios Disponiveis</h2>
                  {duracaoTotal > 0 && (
                    <span className="text-xs text-gray-400 ml-auto">{duracaoTotal}min</span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {todosSlots.map(slot => {
                    const disponivel = slotsDisponiveis.includes(slot)
                    const selecionado = horaSel === slot
                    return (
                      <button
                        key={slot}
                        disabled={!disponivel}
                        onClick={() => setHoraSel(slot)}
                        className={`py-2.5 rounded-xl text-sm font-medium transition-all ${
                          selecionado
                            ? 'bg-[#907AD6] text-white'
                            : disponivel
                              ? 'bg-white border-2 border-gray-100 text-gray-700 hover:border-[#907AD6]/40'
                              : 'bg-gray-50 text-gray-300 cursor-not-allowed line-through'
                        }`}
                      >
                        {slot}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Resumo + Botão Avançar */}
            {servicoSel && horaSel && (
              <div className="bg-white rounded-2xl shadow-sm p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Profissional</span>
                  <span className="font-medium text-gray-800">{profissionalSel?.nome}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Servico</span>
                  <span className="font-medium text-gray-800">{servicoSel.nome}</span>
                </div>
                {upsellIds.length > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Adicionais</span>
                    <span className="font-medium text-gray-800">{fmt(upsellTotal.preco)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Horario</span>
                  <span className="font-medium text-gray-800">{horaSel} - {horaFim}</span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-gray-100">
                  <span className="font-bold text-gray-700">Total</span>
                  <span className="font-bold text-gray-900">{fmt(servicoSel.precoBase + upsellTotal.preco)}</span>
                </div>
              </div>
            )}

            <Button
              disabled={!podeIrParaStep3}
              onClick={() => setStep(3)}
              className="w-full py-3.5 bg-[#907AD6] hover:bg-[#7D6AC2] text-white rounded-2xl font-bold text-sm disabled:opacity-50 border-0"
            >
              Continuar
            </Button>
          </div>
        )}

        {/* STEP 3: Dados do Cliente */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#907AD6]" />
                <h2 className="text-sm font-semibold text-gray-700">Seus Dados</h2>
              </div>
              <p className="text-xs text-gray-400">Precisamos do seu nome e WhatsApp para confirmar</p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Nome completo *</label>
                <input
                  type="text"
                  value={clienteNome}
                  onChange={e => setClienteNome(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 outline-none focus:border-[#907AD6] transition-colors"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">WhatsApp</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="tel"
                    value={clienteTelefone}
                    onChange={e => setClienteTelefone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 outline-none focus:border-[#907AD6] transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Resumo final */}
            <div className="bg-white rounded-2xl shadow-sm p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Profissional</span>
                <span className="font-medium text-gray-800">{profissionalSel?.nome}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Servico</span>
                <span className="font-medium text-gray-800">{servicoSel?.nome}</span>
              </div>
              {upsellIds.length > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Adicionais</span>
                  <span className="font-medium text-gray-800">{fmt(upsellTotal.preco)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Data/Hora</span>
                <span className="font-medium text-gray-800">{String(diaSel).padStart(2, '0')}/{String(mes + 1).padStart(2, '0')}/{ano} as {horaSel} - {horaFim}</span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-gray-100">
                <span className="font-bold text-gray-700">Total</span>
                <span className="font-bold text-gray-900">{fmt((servicoSel?.precoBase ?? 0) + upsellTotal.preco)}</span>
              </div>
            </div>

            {erroMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-600">{erroMsg}</div>
            )}

            <Button
              onClick={confirmar}
              disabled={criando || !clienteNome.trim()}
              className="w-full py-3.5 bg-[#907AD6] hover:bg-[#7D6AC2] text-white rounded-2xl font-bold text-sm disabled:opacity-50 border-0"
            >
              {criando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Agendando...</> : 'Confirmar Agendamento'}
            </Button>
          </div>
        )}
      </main>
    </div>
  )
}

export default function AgendarPublico() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#907AD6]" />
      </div>
    }>
      <AgendarPublicoContent />
    </Suspense>
  )
}

