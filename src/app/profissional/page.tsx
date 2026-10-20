'use client'

import { useEffect, useState, useCallback } from 'react'
import { Calendar, Clock, DollarSign, ChevronRight, User, Briefcase, CheckCircle2, XCircle, Lock, Plus, Loader2, CreditCard, Share2, Copy, Check } from 'lucide-react'
import Link from 'next/link'
import { ProfissionalNav } from '@/components/profissional-nav'
import { PortalState, StatusBadge, formatarMoeda } from '@/components/profissional/portal-ui'

interface AgendamentoItem {
  id: string
  horario: string
  data: string
  cliente: string
  clienteTelefone: string
  servico: string
  servicoId: string
  preco: number
  status: string
  observacoes?: string | null
  duracaoMinutos?: number
  adicionais: { id: string; nome: string; preco: number }[]
}

interface ProfissionalData {
  profissional: { id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number; ativo: boolean }
  salao: { nome: string; slug: string; horaAbertura: number; horaFechamento: number }
  resumo: { agendamentosHoje: number; totalAtendidos: number; saldoAPagar: number; servicosVinculados: { id: string; nome: string; precoBase: number; duracaoMinutos: number }[] }
}

export default function ProfissionalPage() {
  const [data, setData] = useState<ProfissionalData | null>(null)
  const [agendamentos, setAgendamentos] = useState<AgendamentoItem[]>([])
  const [error, setError] = useState('')
  const [linkCopiado, setLinkCopiado] = useState(false)
  const [dataSelecionada, setDataSelecionada] = useState(() => {
    const h = new Date()
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`
  })

  // State dos Modais
  const [modalFecharAtendimento, setModalFecharAtendimento] = useState<AgendamentoItem | null>(null)
  const [formaPagamento, setFormaPagamento] = useState<'pix' | 'dinheiro' | 'debito' | 'credito_vista' | 'credito_parcelado'>('pix')
  const [valorCobrado, setValorCobrado] = useState<string>('')
  const [valorGorjeta, setValorGorjeta] = useState<string>('')
  const [enviandoFechar, setEnviandoFechar] = useState(false)
  const [erroFechar, setErroFechar] = useState('')

  const [modalCancelar, setModalCancelar] = useState<AgendamentoItem | null>(null)
  const [enviandoCancelar, setEnviandoCancelar] = useState(false)
  const [erroCancelar, setErroCancelar] = useState('')

  const [modalBloqueio, setModalBloqueio] = useState(false)
  const [horaInicioBloqueio, setHoraInicioBloqueio] = useState('12:00')
  const [duracaoBloqueio, setDuracaoBloqueio] = useState(60)
  const [motivoBloqueio, setMotivoBloqueio] = useState('Intervalo / Almoco')
  const [enviandoBloqueio, setEnviandoBloqueio] = useState(false)
  const [erroBloqueio, setErroBloqueio] = useState('')

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch('/api/profissional/me')
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar os dados')
      setData(json)
    } catch (err) { throw err }
  }, [])

  const fetchAgenda = useCallback(async (dataStr: string) => {
    try {
      const res = await fetch(`/api/profissional/agenda?data=${dataStr}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar a agenda')
      setAgendamentos(json.agendamentos || [])
    } catch (err) { throw err }
  }, [])

  const recarregarTudo = useCallback(() => {
    Promise.all([fetchMe(), fetchAgenda(dataSelecionada)]).catch(() => {})
  }, [fetchMe, fetchAgenda, dataSelecionada])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([fetchMe(), fetchAgenda(dataSelecionada)])
        .then(() => setError(''))
        .catch(err => setError(err instanceof Error ? err.message : 'Nao foi possivel carregar o portal'))
    }, 0)
    return () => window.clearTimeout(timer)
  }, [fetchMe, fetchAgenda, dataSelecionada])

  const formatDate = (d: string) => {
    const [y, m, day] = d.split('-')
    return new Date(Number(y), Number(m) - 1, Number(day)).toLocaleDateString('pt-BR', {
      weekday: 'long', day: 'numeric', month: 'short'
    })
  }

  // Handler: Fechar Atendimento / Comanda
  const handleConfirmarFechar = async () => {
    if (!modalFecharAtendimento) return
    setEnviandoFechar(true)
    setErroFechar('')
    try {
      const body: any = {
        agendamentoId: modalFecharAtendimento.id,
        formaPagamento,
      }
      if (valorCobrado && !isNaN(Number(valorCobrado))) {
        body.valorCobrado = Number(valorCobrado)
      }
      if (valorGorjeta && !isNaN(Number(valorGorjeta))) {
        body.valorGorjeta = Number(valorGorjeta)
      }

      const res = await fetch('/api/atendimentos/fechar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Erro ao fechar comanda')

      setModalFecharAtendimento(null)
      recarregarTudo()
    } catch (err) {
      setErroFechar(err instanceof Error ? err.message : 'Erro ao fechar atendimento')
    } finally {
      setEnviandoFechar(false)
    }
  }

  // Handler: Cancelar Agendamento
  const handleConfirmarCancelar = async () => {
    if (!modalCancelar) return
    setEnviandoCancelar(true)
    setErroCancelar('')
    try {
      const res = await fetch('/api/agenda/cancelar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agendamentoId: modalCancelar.id }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Erro ao cancelar agendamento')

      setModalCancelar(null)
      recarregarTudo()
    } catch (err) {
      setErroCancelar(err instanceof Error ? err.message : 'Erro ao cancelar agendamento')
    } finally {
      setEnviandoCancelar(false)
    }
  }

  // Handler: Cadastrar Bloqueio
  const handleConfirmarBloqueio = async () => {
    setEnviandoBloqueio(true)
    setErroBloqueio('')
    try {
      const res = await fetch('/api/profissional/bloqueio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: dataSelecionada,
          horaInicio: horaInicioBloqueio,
          duracaoMinutos: duracaoBloqueio,
          motivo: motivoBloqueio,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Erro ao cadastrar bloqueio')

      setModalBloqueio(false)
      recarregarTudo()
    } catch (err) {
      setErroBloqueio(err instanceof Error ? err.message : 'Erro ao salvar bloqueio')
    } finally {
      setEnviandoBloqueio(false)
    }
  }

  if (!data && !error) {
    return <main className="min-h-screen bg-[#FAF9F6]"><PortalState kind="loading" title="Carregando portal" /></main>
  }
  if (error || !data) {
    return <main className="min-h-screen bg-[#FAF9F6]"><PortalState kind="error" description={error} onRetry={() => window.location.reload()} /></main>
  }

  const nomeProfissional = data?.profissional.nome || 'Profissional'

  const handleCopiarLinkPessoal = () => {
    if (!data) return
    const url = `${window.location.origin}/${data.salao.slug}/agendar?profissional=${data.profissional.id}`
    navigator.clipboard.writeText(url)
    setLinkCopiado(true)
    setTimeout(() => setLinkCopiado(false), 2500)
  }

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {/* Header */}
      <div className="border-b border-gray-100 bg-white px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs text-gray-400 font-medium">{data?.salao.nome || 'Salão'}</p>
          <h1 className="text-xl font-bold text-gray-900 mt-0.5">
            Olá, <span className="text-[#F28482]">{nomeProfissional}</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            {data?.profissional.tipoVinculo === 'sublocada' ? 'Profissional sublocada' : 'Profissional comissionada'}
          </p>
        </div>
      </div>

      {/* Banner de Divulgação: Meu Link Pessoal (DEC-022) */}
      <div className="mx-auto mt-4 max-w-5xl px-3 sm:px-6">
        <div className="bg-gradient-to-r from-[#907AD6]/10 via-[#F28482]/10 to-[#907AD6]/5 rounded-2xl p-4 border border-[#907AD6]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-[#907AD6] shadow-xs shrink-0">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">Meu Link de Agendamento</p>
              <p className="text-[11px] text-gray-600 mt-0.5">
                Compartilhe com suas clientes para agendarem diretamente com você.
              </p>
            </div>
          </div>
          <button
            onClick={handleCopiarLinkPessoal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#907AD6] text-white text-xs font-bold hover:bg-[#7D6AC2] transition-all shadow-xs active:scale-95 shrink-0"
          >
            {linkCopiado ? (
              <>
                <Check className="h-4 w-4" /> Link Copiado!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copiar Meu Link
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="mx-auto mt-4 grid max-w-5xl grid-cols-3 gap-2 px-3 sm:gap-3 sm:px-6">
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <Calendar className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{data?.resumo.agendamentosHoje || 0}</p>
          <p className="text-[10px] text-gray-400">Hoje</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <Clock className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{data?.resumo.totalAtendidos || 0}</p>
          <p className="text-[10px] text-gray-400">Atendidos</p>
        </div>
        <div className="bg-white rounded-2xl p-3 text-center border border-gray-100 shadow-xs">
          <DollarSign className="h-4 w-4 text-[#F28482] mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">
            R$ {(data?.resumo.saldoAPagar || 0).toFixed(0)}
          </p>
          <p className="text-[10px] text-gray-400">A receber</p>
        </div>
      </div>

      {/* Seletor de data e ação de Bloqueio */}
      <div className="mx-auto mt-5 max-w-5xl px-3 sm:px-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Agenda</h2>
            <p className="text-xs text-gray-400 capitalize mt-0.5">{formatDate(dataSelecionada)}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setErroBloqueio(''); setModalBloqueio(true) }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#907AD6] text-white text-xs font-semibold hover:bg-[#7D6AC2] transition-colors shadow-xs"
            >
              <Lock className="h-3.5 w-3.5" />
              Bloquear Horario
            </button>
            <input
              type="date"
              value={dataSelecionada}
              onChange={e => setDataSelecionada(e.target.value)}
              aria-label="Data da agenda"
              className="min-h-10 rounded-xl border border-gray-200 bg-white px-2.5 text-xs text-gray-700 outline-none focus:border-[#907AD6]"
            />
          </div>
        </div>
      </div>

      {/* Lista de agendamentos */}
      <div className="mx-auto grid max-w-5xl gap-3 px-3 sm:px-6 md:grid-cols-2">
        {agendamentos.length === 0 ? (
          <div className="md:col-span-2"><PortalState kind="empty" title="Nenhum agendamento" description="Voce nao tem agendamentos neste dia." /></div>
        ) : (
          agendamentos.map(item => {
            const podeOperar = item.status === 'agendado' || item.status === 'confirmado'
            const eBloqueio = item.status === 'bloqueado' || item.status === 'bloqueio'

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex flex-col justify-between gap-3 transition-all hover:border-gray-200"
              >
                <div className="flex items-start gap-3">
                  <div className="bg-[#F28482]/10 rounded-xl px-3 py-2 text-center shrink-0">
                    <p className="text-sm font-bold text-[#F28482]">{item.horario}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{item.cliente}</p>
                    <p className="text-xs text-gray-500 truncate">{eBloqueio ? (item.observacoes || 'Bloqueio de Horario') : item.servico}</p>
                    {item.duracaoMinutos && <p className="text-[10px] text-gray-400">{item.duracaoMinutos} min</p>}
                    {item.adicionais.length > 0 && (
                      <p className="text-[10px] text-gray-400 truncate mt-0.5">
                        +{item.adicionais.map(a => a.nome).join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <StatusBadge status={item.status} />
                    {!eBloqueio && (
                      <p className="text-xs font-bold text-gray-700">
                        {formatarMoeda(item.preco)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Ações Visuais do Profissional (DEC-021) */}
                {podeOperar && (
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-end gap-2">
                    <button
                      onClick={() => {
                        setValorCobrado(String(item.preco))
                        setValorGorjeta('')
                        setFormaPagamento('pix')
                        setErroFechar('')
                        setModalFecharAtendimento(item)
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-green-50 text-green-700 border border-green-200 text-xs font-semibold hover:bg-green-100 transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Fechar Comanda
                    </button>
                    <button
                      onClick={() => {
                        setErroCancelar('')
                        setModalCancelar(item)
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 transition-colors"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Links rapidos */}
      {data && (
        <div className="mx-auto mt-6 max-w-5xl space-y-2 px-3 sm:px-6">
          <Link
            href="/profissional/servicos"
            className="flex items-center justify-between bg-white rounded-2xl p-4 border border-gray-100 hover:bg-gray-50 transition-colors shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
                <Briefcase className="h-4 w-4 text-[#F28482]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Meus servicos</p>
                <p className="text-xs text-gray-400">{data.resumo.servicosVinculados.length} servico(s)</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" />
          </Link>
          <Link
            href="/profissional/perfil"
            className="flex items-center justify-between bg-white rounded-2xl p-4 border border-gray-100 hover:bg-gray-50 transition-colors shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F28482]/10 flex items-center justify-center">
                <User className="h-4 w-4 text-[#F28482]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Meu perfil</p>
                <p className="text-xs text-gray-400">{nomeProfissional}</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300" />
          </Link>
        </div>
      )}

      {/* --- MODAL 1: FECHAR COMANDA / ATENDIMENTO --- */}
      {modalFecharAtendimento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" /> Fechar Comanda
              </h3>
              <button
                onClick={() => setModalFecharAtendimento(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 rounded-full hover:bg-gray-100"
              >
                &times;
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-gray-600 bg-gray-50 p-3 rounded-2xl">
              <p><span className="font-semibold text-gray-900">Cliente:</span> {modalFecharAtendimento.cliente}</p>
              <p><span className="font-semibold text-gray-900">Servico:</span> {modalFecharAtendimento.servico}</p>
              {modalFecharAtendimento.adicionais.length > 0 && (
                <p><span className="font-semibold text-gray-900">Adicionais:</span> {modalFecharAtendimento.adicionais.map(a => a.nome).join(', ')}</p>
              )}
              <p><span className="font-semibold text-gray-900">Valor Original:</span> {formatarMoeda(modalFecharAtendimento.preco)}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Forma de Pagamento *</label>
                <select
                  value={formaPagamento}
                  onChange={e => setFormaPagamento(e.target.value as any)}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-gray-200 bg-white focus:border-[#907AD6] outline-none"
                >
                  <option value="pix">PIX</option>
                  <option value="dinheiro">Dinheiro</option>
                  <option value="debito">Cartao de Debito</option>
                  <option value="credito_vista">Cartao de Credito (A Vista)</option>
                  <option value="credito_parcelado">Cartao de Credito (Parcelado)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Valor Cobrado (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={valorCobrado}
                    onChange={e => setValorCobrado(e.target.value)}
                    placeholder={String(modalFecharAtendimento.preco)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 outline-none focus:border-[#907AD6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Gorjeta (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={valorGorjeta}
                    onChange={e => setValorGorjeta(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 outline-none focus:border-[#907AD6]"
                  />
                </div>
              </div>
            </div>

            {erroFechar && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100">{erroFechar}</p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setModalFecharAtendimento(null)}
                className="flex-1 py-2.5 text-xs font-semibold text-gray-600 rounded-xl hover:bg-gray-100 border border-gray-200"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarFechar}
                disabled={enviandoFechar}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-xs"
              >
                {enviandoFechar ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar e Fechar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 2: CANCELAR AGENDAMENTO --- */}
      {modalCancelar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-600" /> Cancelar Agendamento
              </h3>
              <button
                onClick={() => setModalCancelar(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 rounded-full hover:bg-gray-100"
              >
                &times;
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Tem certeza de que deseja cancelar o agendamento de <span className="font-bold text-gray-900">{modalCancelar.cliente}</span> para <span className="font-bold text-gray-900">{modalCancelar.servico}</span> as {modalCancelar.horario}?
            </p>

            {erroCancelar && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100">{erroCancelar}</p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setModalCancelar(null)}
                className="flex-1 py-2.5 text-xs font-semibold text-gray-600 rounded-xl hover:bg-gray-100 border border-gray-200"
              >
                Voltar
              </button>
              <button
                onClick={handleConfirmarCancelar}
                disabled={enviandoCancelar}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-xs"
              >
                {enviandoCancelar ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirmar Cancelamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 3: CADASTRAR BLOQUEIO DE HORÁRIO --- */}
      {modalBloqueio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Lock className="h-5 w-5 text-[#907AD6]" /> Cadastrar Bloqueio de Horario
              </h3>
              <button
                onClick={() => setModalBloqueio(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 rounded-full hover:bg-gray-100"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Data</label>
                <input
                  type="text"
                  value={formatDate(dataSelecionada)}
                  disabled
                  className="w-full px-3 py-2 text-xs rounded-xl bg-gray-100 text-gray-500 border border-gray-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Horario Inicio *</label>
                  <input
                    type="time"
                    value={horaInicioBloqueio}
                    onChange={e => setHoraInicioBloqueio(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 outline-none focus:border-[#907AD6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Duracao (minutos)</label>
                  <select
                    value={duracaoBloqueio}
                    onChange={e => setDuracaoBloqueio(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 outline-none focus:border-[#907AD6]"
                  >
                    <option value={30}>30 minutos</option>
                    <option value={60}>1 hora (60m)</option>
                    <option value={90}>1h30m (90m)</option>
                    <option value={120}>2 horas (120m)</option>
                    <option value={240}>Turno (4 horas)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Motivo do Bloqueio</label>
                <input
                  type="text"
                  value={motivoBloqueio}
                  onChange={e => setMotivoBloqueio(e.target.value)}
                  placeholder="Ex: Almoco, Compromisso pessoal, Curso"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 outline-none focus:border-[#907AD6]"
                />
              </div>
            </div>

            {erroBloqueio && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100">{erroBloqueio}</p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setModalBloqueio(false)}
                className="flex-1 py-2.5 text-xs font-semibold text-gray-600 rounded-xl hover:bg-gray-100 border border-gray-200"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarBloqueio}
                disabled={enviandoBloqueio}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-[#907AD6] hover:bg-[#7D6AC2] rounded-xl disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-xs"
              >
                {enviandoBloqueio ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar Bloqueio'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ProfissionalNav />
    </main>
  )
}
