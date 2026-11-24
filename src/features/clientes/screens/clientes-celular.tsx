'use client'

import * as React from 'react'
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChevronLeftIcon,
  MailIcon,
  MessageCircleIcon,
  PhoneIcon,
  PlusIcon,
  QuoteIcon,
  ScissorsIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView, Sheet3 } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import type { ClienteLinha, FichaCliente } from '../api/clientes-client'
import { formatarReais, formatarTelefone, formatarUltimaVisita } from '../model/clientes-model'
import { useFichaCliente, useListaClientes, useMutacoesCliente, useOrigensClientes, useReativacaoClientes } from '../hooks/use-clientes'

export interface ClientesCelularProps {
  salaoId: string
  papel: string
}

type FiltroAba = 'todas' | 'sumidas' | 'hoje'

function tagDe(c: ClienteLinha): { texto: string; tom: 'ok' | 'wait' | 'warn' } {
  if (c.ritmo === 'passou') {
    return { texto: `Sumida há ${c.cicloDias} dias`, tom: 'warn' }
  }
  if (c.ultimaVisita) {
    return { texto: formatarUltimaVisita(c.ultimaVisita), tom: 'wait' }
  }
  return { texto: `${c.visitas} visitas`, tom: 'ok' }
}

function FormularioEditarCliente({
  ficha,
  salaoId,
  onFechar,
}: {
  ficha: FichaCliente
  salaoId: string
  onFechar: () => void
}) {
  const { salvar } = useMutacoesCliente(salaoId)
  const [nome, setNome] = React.useState(ficha.nome)
  const [telefone, setTelefone] = React.useState(ficha.telefone)
  const [email, setEmail] = React.useState(ficha.email ?? '')
  const [diaAniv, setDiaAniv] = React.useState(ficha.aniversario?.dia ? String(ficha.aniversario.dia) : '')
  const [mesAniv, setMesAniv] = React.useState(ficha.aniversario?.mes ? String(ficha.aniversario.mes) : '')
  const [optOut, setOptOut] = React.useState(ficha.optOutComunicacao ?? false)
  const [salvando, setSalvando] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nome.trim()) return
    setSalvando(true)
    try {
      const dia = Number(diaAniv)
      const mes = Number(mesAniv)
      const aniversario = dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 ? { dia, mes } : null
      await salvar.mutateAsync({
        id: ficha.id,
        nome: nome.trim(),
        telefone: telefone.trim() || undefined,
        email: email.trim() || null,
        aniversario,
        optOutComunicacao: optOut,
      })
      toast('Perfil atualizado com sucesso')
      onFechar()
    } catch {
      toast('Não foi possível salvar as alterações')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 pb-2">
      <div>
        <label className="text-meta font-medium text-ink-2">Nome</label>
        <input
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className={cn(
            'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
            focusRing,
          )}
          required
        />
      </div>

      <div>
        <label className="text-meta font-medium text-ink-2">WhatsApp / Telefone</label>
        <input
          type="tel"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder="(11) 99999-9999"
          className={cn(
            'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
            focusRing,
          )}
        />
      </div>

      <div>
        <label className="text-meta font-medium text-ink-2">E-mail</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="cliente@exemplo.com"
          className={cn(
            'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
            focusRing,
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-meta font-medium text-ink-2">Dia do aniversário</label>
          <input
            type="number"
            min={1}
            max={31}
            value={diaAniv}
            onChange={(e) => setDiaAniv(e.target.value)}
            placeholder="Dia (1–31)"
            className={cn(
              'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
              focusRing,
            )}
          />
        </div>
        <div>
          <label className="text-meta font-medium text-ink-2">Mês do aniversário</label>
          <input
            type="number"
            min={1}
            max={12}
            value={mesAniv}
            onChange={(e) => setMesAniv(e.target.value)}
            placeholder="Mês (1–12)"
            className={cn(
              'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
              focusRing,
            )}
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5 py-1 text-body-sm text-ink-2 cursor-pointer">
        <input
          type="checkbox"
          checked={optOut}
          onChange={(e) => setOptOut(e.target.checked)}
          className="size-4 rounded border-ink/20 text-purple-ink"
        />
        <span>Não quer receber mensagens automáticas</span>
      </label>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onFechar}
          className={cn(
            'min-h-11 flex-1 rounded-full bg-tile-2 px-4 text-body font-semibold text-ink',
            focusRing,
          )}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={salvando || !nome.trim()}
          className={cn(
            'min-h-11 flex-1 rounded-full bg-[#17181D] px-4 text-body font-semibold text-white shadow-lift disabled:opacity-50',
            focusRing,
          )}
        >
          {salvando ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}

function FormularioNovaCliente({
  salaoId,
  onFechar,
}: {
  salaoId: string
  onFechar: () => void
}) {
  const { salvar } = useMutacoesCliente(salaoId)
  const [nome, setNovoNome] = React.useState('')
  const [telefone, setNovoTelefone] = React.useState('')
  const [salvando, setSalvando] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nome.trim()) return
    setSalvando(true)
    try {
      await salvar.mutateAsync({
        nome: nome.trim(),
        telefone: telefone.trim() || undefined,
      })
      toast('Cliente cadastrada com sucesso')
      setNovoNome('')
      setNovoTelefone('')
      onFechar()
    } catch {
      toast('Não foi possível cadastrar a cliente')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 pb-2">
      <div>
        <label className="text-meta font-medium text-ink-2">Nome</label>
        <input
          type="text"
          value={nome}
          onChange={(e) => setNovoNome(e.target.value)}
          placeholder="Nome completo da cliente"
          autoFocus
          className={cn(
            'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
            focusRing,
          )}
          required
        />
      </div>

      <div>
        <label className="text-meta font-medium text-ink-2">WhatsApp</label>
        <input
          type="tel"
          value={telefone}
          onChange={(e) => setNovoTelefone(e.target.value)}
          placeholder="(11) 99999-9999"
          className={cn(
            'mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-body-lg text-ink shadow-sm ring-1 ring-inset ring-ink/10 outline-none',
            focusRing,
          )}
        />
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onFechar}
          className={cn(
            'min-h-11 flex-1 rounded-full bg-tile-2 px-4 text-body font-semibold text-ink',
            focusRing,
          )}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={salvando || !nome.trim()}
          className={cn(
            'min-h-11 flex-1 rounded-full bg-[#17181D] px-4 text-body font-semibold text-white shadow-lift disabled:opacity-50',
            focusRing,
          )}
        >
          {salvando ? 'Cadastrando...' : 'Cadastrar'}
        </button>
      </div>
    </form>
  )
}

function FichaClienteCelular({
  salaoId,
  clienteId,
  onVoltar,
}: {
  salaoId: string
  clienteId: string
  onVoltar: () => void
}) {
  const { consulta, ficha } = useFichaCliente(salaoId, clienteId)
  const [modalEditar, setModalEditar] = React.useState(false)

  return (
    <div className="mx-auto flex w-full max-w-md flex-col pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onVoltar}
          aria-label="Voltar"
          className={cn(
            'glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-95',
            focusRing,
          )}
        >
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setModalEditar(true)}
          aria-label="Editar"
          className={cn(
            'glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-95',
            focusRing,
          )}
        >
          <SettingsIcon className="size-4.5" aria-hidden="true" />
        </button>
      </div>

      <ReadStateView
        state={toReadState(consulta)}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar a cliente"
        rows={4}
        className="mt-3"
      >
        {(ficha) => (
          <>
            <div className="mt-3 text-center">
              <Avatar nome={ficha.nome} tamanho={84} className="mx-auto shadow-md" />
              <h1 className="mt-2.5 text-heading leading-tight font-semibold tracking-[-0.02em] text-ink">
                {ficha.nome}
              </h1>
              <p className="mt-1 text-body-sm text-ink-3">
                {formatarTelefone(ficha.telefone)}{ficha.visitas > 0 && ficha.ultimaVisita ? ` · última visita ${formatarUltimaVisita(ficha.ultimaVisita)}` : ''}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <a
                href={`tel:${ficha.telefone.replace(/\D/g, '')}`}
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <PhoneIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-label font-medium text-ink">Ligar</span>
              </a>

              <a
                href={`https://wa.me/55${ficha.telefone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <MessageCircleIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-label font-medium text-ink">WhatsApp</span>
              </a>

              <a
                href="/agenda"
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <CalendarIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-label font-medium text-ink">Agendar</span>
              </a>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-title-lg font-bold text-ink">{ficha.visitas}</div>
                <div className="text-caption text-ink-3">visitas</div>
              </div>
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-title-lg font-bold text-ink">
                  {ficha.totalGasto ? formatarReais(ficha.totalGasto / Math.max(1, ficha.visitas)) : '—'}
                </div>
                <div className="text-caption text-ink-3">por visita</div>
              </div>
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-title-lg font-bold text-ink">
                  {ficha.ultimaVisita ? formatarUltimaVisita(ficha.ultimaVisita) : '—'}
                </div>
                <div className="text-caption text-ink-3">última visita</div>
              </div>
            </div>

            {ficha.ritmo === 'passou' ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-amber-500/10 p-3.5 ring-1 ring-amber-500/20">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-amber-700 shadow-sm">
                  <UsersIcon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-body-sm font-semibold text-ink">Sem visitas recentes</b>
                  <span className="block text-caption text-ink-3">Ciclo estimado em {ficha.cicloDias} dias</span>
                </div>
                <a
                  href={`https://wa.me/55${ficha.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá, ${ficha.nome}! Notamos que faz um tempo desde sua última visita. Gostaria de agendar um horário?`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-full bg-[#17181D] px-3.5 py-1.5 text-meta font-semibold text-white shadow-lift"
                >
                  Chamar
                </a>
              </div>
            ) : null}

            <section className="mt-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-title-sm font-semibold tracking-[-0.01em] text-ink">Perfil</h2>
                <button
                  type="button"
                  onClick={() => setModalEditar(true)}
                  className="text-body-sm font-medium text-purple-ink hover:underline"
                >
                  Editar
                </button>
              </div>

              <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                    <CalendarIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-body font-medium text-ink">Aniversário</b>
                    <span className="block text-meta text-ink-3">
                      {ficha.aniversario ? `${String(ficha.aniversario.dia).padStart(2, '0')}/${String(ficha.aniversario.mes).padStart(2, '0')}` : 'Não informado'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                    <MailIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-body font-medium text-ink">E-mail</b>
                    <span className="block text-meta text-ink-3">{ficha.email || 'Não informado'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                    <SparklesIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-body font-medium text-ink">Como conheceu</b>
                    <span className="block text-meta text-ink-3">{ficha.origem || 'Não informado'}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-5">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-title-sm font-semibold tracking-[-0.01em] text-ink">Cuidados</h2>
                <span className="text-meta text-ink-3">dado de saúde</span>
              </div>

              <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
                {ficha.cuidados && ficha.cuidados.length > 0 ? (
                  ficha.cuidados.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/10 text-amber-700">
                        <AlertTriangleIcon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block text-body font-semibold text-ink">{c.texto}</b>
                        <span className="block text-meta text-ink-3">Aparece para a profissional antes do atendimento</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-4 text-center text-label text-ink-3">
                    <b>Nenhum cuidado informado</b>
                    <p className="mt-0.5">A cliente pode completar pelo link da reserva, ou a equipe registra no atendimento.</p>
                  </div>
                )}
              </div>
            </section>

            {ficha.anotacoes && ficha.anotacoes.length > 0 ? (
              <section className="mt-5">
                <h2 className="px-1 text-title-sm font-semibold tracking-[-0.01em] text-ink">Observação</h2>
                <div className="mt-2 flex items-start gap-2.5 rounded-[22px] bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7 text-body-sm text-ink">
                  <QuoteIcon className="size-4 text-purple-ink shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{ficha.anotacoes[0].texto}</span>
                </div>
              </section>
            ) : null}

            {ficha.historico && ficha.historico.length > 0 ? (
              <section className="mt-5">
                <h2 className="px-1 text-title-sm font-semibold tracking-[-0.01em] text-ink">Histórico</h2>
                <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
                  {ficha.historico.map((h, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                        <ScissorsIcon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block text-body font-semibold text-ink">{h.servico.nome}</b>
                        <span className="block text-meta text-ink-3">
                          {formatarUltimaVisita(h.data)} · com {h.profissional.nome}
                        </span>
                      </div>
                      {h.valor ? (
                        <span className="text-body font-semibold text-ink tabular-nums">
                          {formatarReais(h.valor)}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </ReadStateView>

      {ficha ? (
        <Sheet3
          open={modalEditar}
          onOpenChange={setModalEditar}
          title="Editar perfil"
          description="Atualize os dados cadastrais da cliente"
        >
          <FormularioEditarCliente
            ficha={ficha}
            salaoId={salaoId}
            onFechar={() => setModalEditar(false)}
          />
        </Sheet3>
      ) : null}
    </div>
  )
}

const CORES_ORIGEM = ['#907AD6', '#F28482', '#C9C3EE', '#E7D2C0', '#9AD0B8', '#F2C879']
const ROTULOS_ORIGEM: Record<string, string> = {
  link_reserva: 'Link de reserva',
  nao_informada: 'Não informada',
  balcao: 'Balcão',
  indicacao: 'Indicação',
  instagram: 'Instagram',
  google: 'Google',
}

function rotuloOrigem(o: string): string {
  const chave = o.toLowerCase()
  if (ROTULOS_ORIGEM[chave]) return ROTULOS_ORIGEM[chave]
  const limpo = o.replace(/_/g, ' ')
  return limpo.charAt(0).toUpperCase() + limpo.slice(1)
}

function nomeDoMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  if (!a || !m) return ''
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, 1)))
}

function BlocoOrigens({ salaoId }: { salaoId: string }) {
  const { data } = useOrigensClientes(salaoId)
  if (!data) return null
  const itens = [...data.origens].filter((o) => o.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade)
  return (
    <section aria-label="De onde vêm as clientes novas">
      <div className="mt-6 flex items-baseline justify-between px-1">
        <h2 className="text-title-sm font-semibold tracking-[-0.01em] text-ink">De onde vêm as clientes novas</h2>
        <span className="text-meta text-ink-3">{nomeDoMes(data.mes)}</span>
      </div>
      <div className="mt-2 rounded-[22px] bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
        {itens.length === 0 ? (
          <p className="py-2 text-center text-label text-ink-3">Nenhuma cliente nova neste mês.</p>
        ) : (
          <>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {itens.map((o, i) => (
                <i key={o.origem} style={{ flex: o.quantidade, background: CORES_ORIGEM[i % CORES_ORIGEM.length] }} />
              ))}
            </div>
            <ul className="mt-3 flex flex-col gap-1.5">
              {itens.map((o, i) => (
                <li key={o.origem} className="flex items-center gap-2 text-body-sm text-ink-2">
                  <i className="size-2.5 rounded-full" style={{ background: CORES_ORIGEM[i % CORES_ORIGEM.length] }} aria-hidden="true" />
                  <span className="flex-1">{rotuloOrigem(o.origem)}</span>
                  <b className="font-semibold text-ink">{o.quantidade}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function BlocoSugestao({ salaoId, onVerSumidas }: { salaoId: string; onVerSumidas: () => void }) {
  const { data } = useReativacaoClientes(salaoId, true)
  const fila = data?.clientes ?? []
  if (fila.length === 0) return null
  const primeiras = fila.slice(0, 2).map((c) => c.nome.split(' ')[0])
  const nomes = primeiras.join(' e ')
  const dias = Math.min(...fila.map((c) => c.diasSemVir ?? Infinity))
  const unica = fila.length === 1 ? fila[0] : null
  const acao = 'w-full text-center rounded-full bg-[#17181D] px-4 py-2 text-body-sm font-semibold text-white shadow-lift'
  return (
    <section aria-label="Sugestão">
      <h2 className="mt-6 px-1 text-title-sm font-semibold tracking-[-0.01em] text-ink">Sugestão</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-3 rounded-[22px] bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-coral/15 text-coral-ink">
          <UsersIcon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block text-body-lg font-semibold text-ink">Clientes sumidas</b>
          <span className="block text-label text-ink-3">
            {fila.length > 2 ? `${nomes} e mais ${fila.length - 2}` : nomes}
            {Number.isFinite(dias) ? ` · a partir de ${dias} dias sem vir` : ''}
          </span>
        </div>
        {unica && unica.telefone ? (
          <a
            href={`https://wa.me/55${unica.telefone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá, ${unica.nome.split(' ')[0]}! Faz um tempo desde sua última visita. Quer agendar um horário?`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(acao, focusRing)}
          >
            Chamar no WhatsApp
          </a>
        ) : (
          <button type="button" onClick={onVerSumidas} className={cn(acao, focusRing)}>
            Ver sumidas
          </button>
        )}
      </div>
    </section>
  )
}

export function ClientesCelular({ salaoId, papel }: ClientesCelularProps) {
  const [filtro, setFiltro] = React.useState<FiltroAba>('todas')
  const [busca, setBusca] = React.useState('')
  const [clienteSelecionadoId, setClienteSelecionadoId] = React.useState<string | null>(null)
  const [modalNova, setModalNova] = React.useState(false)
  const { itens, consulta } = useListaClientes(salaoId)

  if (clienteSelecionadoId) {
    return (
      <FichaClienteCelular
        salaoId={salaoId}
        clienteId={clienteSelecionadoId}
        onVoltar={() => setClienteSelecionadoId(null)}
      />
    )
  }

  const listaFiltrada = itens.filter((c) => {
    if (busca.trim()) {
      const q = busca.toLowerCase()
      const matchNome = c.nome.toLowerCase().includes(q)
      const matchTel = c.telefone.replace(/\D/g, '').includes(q.replace(/\D/g, ''))
      if (!matchNome && !matchTel) return false
    }
    if (filtro === 'sumidas') return c.ritmo === 'passou'
    if (filtro === 'hoje') return c.ultimaVisita?.toLowerCase().includes('hoje')
    return true
  })

  const countSumidas = itens.filter((c) => c.ritmo === 'passou').length
  const countHoje = itens.filter((c) => c.ultimaVisita?.toLowerCase().includes('hoje')).length

  return (
    <div className="mx-auto flex w-full max-w-md flex-col pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Clientes</h1>
          <p className="text-body text-ink-3">
            {itens.length} {itens.length === 1 ? 'cliente' : 'clientes'}
            {countSumidas > 0 ? ` · ${countSumidas} sumidas` : ''}
          </p>
        </div>
        <button
          type="button"
          aria-label="Nova cliente"
          onClick={() => setModalNova(true)}
          className={cn(
            'grid size-10 place-items-center rounded-full bg-[#17181D] text-white shadow-lift transition-transform active:scale-95',
            focusRing,
          )}
        >
          <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.4} />
        </button>
      </header>

      <label className="mt-3.5 flex h-[46px] items-center gap-2.5 rounded-full bg-tile/90 px-4 text-sm shadow-lift ring-1 ring-inset ring-ink/7">
        <SearchIcon className="size-4 text-ink-3 shrink-0" aria-hidden="true" />
        <input
          type="search"
          placeholder="Nome ou telefone"
          aria-label="Buscar cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-body-lg text-ink placeholder:text-ink-3 outline-none"
        />
      </label>

      <div role="group" aria-label="Filtro" className="relative mt-4 flex rounded-full bg-ink/5 p-[3px]">
        <button
          type="button"
          onClick={() => setFiltro('todas')}
          aria-pressed={filtro === 'todas'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-body-sm transition-all',
            filtro === 'todas'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Todas</span>
        </button>

        <button
          type="button"
          onClick={() => setFiltro('sumidas')}
          aria-pressed={filtro === 'sumidas'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-body-sm transition-all',
            filtro === 'sumidas'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Sumidas</span>
          {countSumidas > 0 ? (
            <em
              className={cn(
                'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-micro font-bold not-italic',
                filtro === 'sumidas' ? 'bg-purple text-white' : 'bg-ink/10 text-ink-2',
              )}
            >
              {countSumidas}
            </em>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => setFiltro('hoje')}
          aria-pressed={filtro === 'hoje'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-body-sm transition-all',
            filtro === 'hoje'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Hoje</span>
          {countHoje > 0 ? (
            <em
              className={cn(
                'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-micro font-bold not-italic',
                filtro === 'hoje' ? 'bg-purple text-white' : 'bg-ink/10 text-ink-2',
              )}
            >
              {countHoje}
            </em>
          ) : null}
        </button>
      </div>

      <ReadStateView
        state={toReadState(consulta)}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar as clientes"
        rows={4}
        className="mt-3.5"
      >
        {() => (
          <div className="divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
            {listaFiltrada.length === 0 ? (
              <div className="py-8 text-center text-body text-ink-3">Nenhuma cliente encontrada.</div>
            ) : (
              listaFiltrada.map((c) => {
                const tag = tagDe(c)
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setClienteSelecionadoId(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setClienteSelecionadoId(c.id)
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 py-2.5 transition-colors active:opacity-70',
                      focusRing,
                    )}
                  >
                    <Avatar nome={c.nome} tamanho={40} />
                    <div className="min-w-0 flex-1">
                      <b className="line-clamp-2 text-body-lg leading-tight font-semibold text-ink">{c.nome}</b>
                      <span className="block truncate text-meta text-ink-3">
                        {c.ultimaVisita ? `Última visita ${formatarUltimaVisita(c.ultimaVisita)} · ` : ''}{c.visitas} visitas
                      </span>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold',
                        tag.tom === 'ok' && 'bg-green/10 text-green-ink',
                        tag.tom === 'wait' && 'bg-black/5 text-ink',
                        tag.tom === 'warn' && 'bg-amber/12 text-amber-ink',
                      )}
                    >
                      {tag.texto}
                    </span>
                  </div>
                )
              })
            )}
          </div>
        )}
      </ReadStateView>

      {papel !== 'recepcionista' ? <BlocoOrigens salaoId={salaoId} /> : null}
      {filtro !== 'hoje' && papel !== 'recepcionista' ? <BlocoSugestao salaoId={salaoId} onVerSumidas={() => setFiltro('sumidas')} /> : null}

      <Sheet3
        open={modalNova}
        onOpenChange={setModalNova}
        title="Nova cliente"
        description="Nome e WhatsApp; o restante você completa depois"
      >
        <FormularioNovaCliente
          salaoId={salaoId}
          onFechar={() => setModalNova(false)}
        />
      </Sheet3>
    </div>
  )
}
