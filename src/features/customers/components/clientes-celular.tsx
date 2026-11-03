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

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import type { ClienteLinha } from '../clients/customers-client'
import { formatarReais, formatarTelefone, formatarUltimaVisita } from '../customers-model'
import { useFichaCliente, useListaClientes } from '../use-customers'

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
          onClick={() => toast.info('Editar cliente')}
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
              <h1 className="mt-2.5 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">
                {ficha.nome}
              </h1>
              <p className="mt-1 text-[13px] text-ink-3">
                {formatarTelefone(ficha.telefone)}{ficha.visitas > 0 && ficha.ultimaVisita ? ` · última visita ${formatarUltimaVisita(ficha.ultimaVisita)}` : ''}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <button
                type="button"
                onClick={() => toast.info(`Ligar para ${ficha.nome}`)}
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <PhoneIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-[12.5px] font-medium text-ink">Ligar</span>
              </button>

              <button
                type="button"
                onClick={() => toast.info(`WhatsApp com ${ficha.nome}`)}
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <MessageCircleIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-[12.5px] font-medium text-ink">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => toast.info(`Agendar para ${ficha.nome}`)}
                className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
              >
                <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
                  <CalendarIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-[12.5px] font-medium text-ink">Agendar</span>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-[19px] font-bold text-ink">{ficha.visitas}</div>
                <div className="text-[11.5px] text-ink-3">visitas</div>
              </div>
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-[19px] font-bold text-ink">
                  {ficha.totalGasto ? formatarReais(ficha.totalGasto / Math.max(1, ficha.visitas)) : '—'}
                </div>
                <div className="text-[11.5px] text-ink-3">por visita</div>
              </div>
              <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
                <div className="text-[19px] font-bold text-ink">
                  {ficha.ultimaVisita ? formatarUltimaVisita(ficha.ultimaVisita) : '—'}
                </div>
                <div className="text-[11.5px] text-ink-3">última visita</div>
              </div>
            </div>

            {ficha.ritmo === 'passou' ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-amber-500/10 p-3.5 ring-1 ring-amber-500/20">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-amber-700 shadow-sm">
                  <UsersIcon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13px] font-semibold text-ink">Sem visitas recentes</b>
                  <span className="block text-[11.5px] text-ink-3">Ciclo estimado em {ficha.cicloDias} dias</span>
                </div>
                <button
                  type="button"
                  onClick={() => toast.info('Abriria o WhatsApp com mensagem pronta')}
                  className="shrink-0 rounded-full bg-[#17181D] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-lift"
                >
                  Chamar
                </button>
              </div>
            ) : null}

            <section className="mt-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Perfil</h2>
                <button
                  type="button"
                  onClick={() => toast.info('Editar perfil da cliente')}
                  className="text-[13px] font-medium text-purple hover:underline"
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
                    <b className="block text-[13.5px] font-medium text-ink">Aniversário</b>
                    <span className="block text-[12px] text-ink-3">
                      {ficha.aniversario ? `${String(ficha.aniversario.dia).padStart(2, '0')}/${String(ficha.aniversario.mes).padStart(2, '0')}` : 'Não informado'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                    <MailIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[13.5px] font-medium text-ink">E-mail</b>
                    <span className="block text-[12px] text-ink-3">{ficha.email || 'Não informado'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                    <SparklesIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[13.5px] font-medium text-ink">Como conheceu</b>
                    <span className="block text-[12px] text-ink-3">{ficha.origem || 'Não informado'}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-5">
              <div className="flex items-baseline justify-between px-1">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Cuidados</h2>
                <span className="text-[12px] text-ink-3">dado de saúde</span>
              </div>

              <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
                {ficha.cuidados && ficha.cuidados.length > 0 ? (
                  ficha.cuidados.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/10 text-amber-700">
                        <AlertTriangleIcon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block text-[13.5px] font-semibold text-ink">{c.texto}</b>
                        <span className="block text-[12px] text-ink-3">Aparece para a profissional antes do atendimento</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-4 text-center text-[12.5px] text-ink-3">
                    <b>Nenhum cuidado informado</b>
                    <p className="mt-0.5">A cliente pode completar pelo link da reserva, ou a equipe registra no atendimento.</p>
                  </div>
                )}
              </div>
            </section>

            {ficha.anotacoes && ficha.anotacoes.length > 0 ? (
              <section className="mt-5">
                <h2 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">Observação</h2>
                <div className="mt-2 flex items-start gap-2.5 rounded-[22px] bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7 text-[13px] text-ink">
                  <QuoteIcon className="size-4 text-purple shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{ficha.anotacoes[0].texto}</span>
                </div>
              </section>
            ) : null}

            {ficha.historico && ficha.historico.length > 0 ? (
              <section className="mt-5">
                <h2 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">Histórico</h2>
                <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
                  {ficha.historico.map((h, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                        <ScissorsIcon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block text-[13.5px] font-semibold text-ink">{h.servico.nome}</b>
                        <span className="block text-[12px] text-ink-3">
                          {formatarUltimaVisita(h.data)} · com {h.profissional.nome}
                        </span>
                      </div>
                      {h.valor ? (
                        <span className="text-[13.5px] font-semibold text-ink tabular-nums">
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
    </div>
  )
}

export function ClientesCelular({ salaoId, papel: _papel }: ClientesCelularProps) {
  const [filtro, setFiltro] = React.useState<FiltroAba>('todas')
  const [busca, setBusca] = React.useState('')
  const [clienteSelecionadoId, setClienteSelecionadoId] = React.useState<string | null>(null)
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
          <p className="text-[13.5px] text-ink-3">
            {itens.length} {itens.length === 1 ? 'cliente' : 'clientes'}
            {countSumidas > 0 ? ` · ${countSumidas} sumidas` : ''}
          </p>
        </div>
        <button
          type="button"
          aria-label="Nova cliente"
          onClick={() => toast.info('Nova cliente: nome e WhatsApp')}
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
          className="flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-3 outline-none"
        />
      </label>

      <div role="group" aria-label="Filtro" className="relative mt-4 flex rounded-full bg-ink/5 p-[3px]">
        <button
          type="button"
          onClick={() => setFiltro('todas')}
          aria-pressed={filtro === 'todas'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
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
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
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
                'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold not-italic',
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
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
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
                'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold not-italic',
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
              <div className="py-8 text-center text-[13.5px] text-ink-3">Nenhuma cliente encontrada.</div>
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
                      <b className="block truncate text-[14px] font-semibold text-ink">{c.nome}</b>
                      <span className="block truncate text-[12px] text-ink-3">
                        {c.ultimaVisita ? `Última visita ${formatarUltimaVisita(c.ultimaVisita)} · ` : ''}{c.visitas} visitas
                      </span>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold',
                        tag.tom === 'ok' && 'bg-[#2E9E6A]/10 text-[#2E9E6A]',
                        tag.tom === 'wait' && 'bg-black/5 text-ink',
                        tag.tom === 'warn' && 'bg-[#C9831A]/12 text-[#C9831A]',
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
    </div>
  )
}
