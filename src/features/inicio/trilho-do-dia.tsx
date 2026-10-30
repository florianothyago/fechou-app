'use client'

import * as React from 'react'
import Link from 'next/link'
import { AlertTriangleIcon, CheckIcon, ClockIcon, SparklesIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { Avatar } from './avatar'
import { BotaoComando } from './comandos-agenda'
import type { Hoje } from './hoje-contract'
import { diaDaSemanaENumero, duracaoTexto, equipeDoDia, horaDe, plural, primeiroNome, profissionalLivre, somarDias } from './hoje-model'

const titulo = 'mb-2.5 flex items-baseline justify-between gap-3 px-0.5 text-[15px] font-semibold tracking-[-0.01em] text-ink'
const linkPequeno = 'inline-flex min-h-11 items-center text-[12.5px] font-semibold text-purple-d md:min-h-0'

interface TrilhoProps {
  hoje: Hoje
  scope: CommandScope | null
  onAbrir: (agendamentoId: string) => void
}

export function NaEspera({ hoje, scope, onAbrir }: TrilhoProps) {
  if (hoje.naEspera.length === 0) return null
  return (
    <section aria-labelledby="trilho-espera">
      <h3 id="trilho-espera" className={titulo}>Na espera</h3>
      <Tile className="p-0">
        <ul>
          {hoje.naEspera.map((espera) => {
            const ocupada = !profissionalLivre(hoje, espera.profissional.id)
            return (
              <li key={espera.agendamentoId} className="flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0">
                <button
                  type="button"
                  onClick={() => onAbrir(espera.agendamentoId)}
                  className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left', focusRing)}
                >
                  <Avatar nome={espera.cliente.nome} tamanho={36} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[14px] font-semibold text-ink">{espera.cliente.nome}</b>
                    <span className="block text-[12.5px] leading-snug text-ink-2">
                      {espera.esperaMin < 1 ? 'chegou agora' : `chegou há ${espera.esperaMin} min`} · {horaDe(espera.horario)} com{' '}
                      {primeiroNome(espera.profissional.nome)} · {ocupada ? 'ela está ocupada' : 'ela está livre'}
                    </span>
                  </span>
                </button>
                <BotaoComando
                  acao="iniciar"
                  agendamentoId={espera.agendamentoId}
                  scope={scope}
                  rotulo="Começar"
                  rotuloAcessivel={`Começar atendimento de ${espera.cliente.nome}`}
                  className="bg-action text-white hover:bg-action-h"
                  aoConfirmar={() => toast(`${primeiroNome(espera.cliente.nome)} em atendimento com ${primeiroNome(espera.profissional.nome)}`)}
                />
              </li>
            )
          })}
        </ul>
      </Tile>
    </section>
  )
}

const LIMITE_PROXIMAS = 4

export function ProximasChegadas({ hoje, scope, onAbrir }: TrilhoProps) {
  const esperando = new Set(hoje.naEspera.map((e) => e.agendamentoId))
  const atendendo = new Set(hoje.emAtendimento.map((a) => a.agendamentoId))
  const lista = [...hoje.proximas].sort((a, b) => a.horario.localeCompare(b.horario))
  const mostradas = lista.slice(0, LIMITE_PROXIMAS)
  const resto = lista.length - mostradas.length
  return (
    <section aria-labelledby="trilho-proximas">
      <h3 id="trilho-proximas" className={titulo}>
        Próximas chegadas
        <Link href="/agenda" className={linkPequeno}>Ver agenda</Link>
      </h3>
      {mostradas.length === 0 ? (
        <Tile className="text-[13.5px] text-ink-2">Ninguém mais chega hoje.</Tile>
      ) : (
        <Tile className="p-0">
          <ul>
            {mostradas.map((p) => {
              const naEspera = esperando.has(p.agendamentoId)
              const emAtendimento = atendendo.has(p.agendamentoId) || p.status === 'em_atendimento'
              return (
                <li key={p.agendamentoId} className="flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0">
                  <button
                    type="button"
                    onClick={() => onAbrir(p.agendamentoId)}
                    className={cn('flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left', focusRing)}
                  >
                    <span className="w-11 shrink-0 pt-0.5 text-[14px] font-semibold tabular-nums text-ink">{horaDe(p.horario)}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[14px] font-semibold text-ink">{p.cliente.nome}</b>
                      <span className="block truncate text-[12.5px] text-ink-2">
                        {p.servico.nome} · {primeiroNome(p.profissional.nome)}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {naEspera ? <PillTag tone="bad" icon={<ClockIcon aria-hidden="true" />}>Na espera</PillTag> : null}
                        {emAtendimento ? <PillTag tone="info">Em atendimento</PillTag> : null}
                        {!naEspera && !emAtendimento && p.confirmacao === 'confirmada' ? (
                          <PillTag tone="info" icon={<CheckIcon aria-hidden="true" />}>Confirmou</PillTag>
                        ) : null}
                        {!naEspera && !emAtendimento && p.confirmacao === 'pendente' ? <PillTag>Não confirmou</PillTag> : null}
                        {p.cliente.primeiraVisita ? <PillTag tone="info">Primeira vez</PillTag> : null}
                        {p.cliente.temCuidado ? (
                          <PillTag tone="warn" icon={<AlertTriangleIcon aria-hidden="true" />}>Cuidado</PillTag>
                        ) : null}
                        {p.cliente.faltasRecentes > 0 ? (
                          <PillTag tone="warn" icon={<AlertTriangleIcon aria-hidden="true" />}>
                            {p.cliente.faltasRecentes} {plural(p.cliente.faltasRecentes, 'falta', 'faltas')}
                          </PillTag>
                        ) : null}
                      </span>
                    </span>
                  </button>
                  {naEspera || emAtendimento ? null : (
                    <BotaoComando
                      acao="chegada"
                      agendamentoId={p.agendamentoId}
                      scope={scope}
                      rotulo="Chegou"
                      rotuloAcessivel={`${p.cliente.nome} chegou`}
                      icone={<CheckIcon className="size-4" aria-hidden="true" />}
                      className="bg-tile-2 text-ink hover:bg-ink/10"
                      aoConfirmar={() => toast(`${primeiroNome(p.cliente.nome)} chegou · ${primeiroNome(p.profissional.nome)} foi avisada`)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
          {resto > 0 ? (
            <Link href="/agenda" className={cn('block border-t border-hair px-4 py-3 text-[12.5px] font-semibold text-purple-d', focusRing)}>
              + {resto} {plural(resto, 'chegada', 'chegadas')} na agenda
            </Link>
          ) : null}
        </Tile>
      )}
    </section>
  )
}

/** Equipe hoje (lab `desk-01`): quem atende, quem está livre e quem está de folga, pela lista do servidor. */
export function EquipeHoje({ hoje }: { hoje: Hoje }) {
  const equipe = equipeDoDia(hoje)
  if (equipe.length === 0) return null
  return (
    <section aria-labelledby="trilho-equipe">
      <h3 id="trilho-equipe" className={titulo}>Equipe hoje</h3>
      <Tile className="p-0">
        <ul>
          {equipe.map((m) => (
            <li key={m.id} data-estado={m.estado} className={cn('flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0', m.estado === 'folga' && 'opacity-60')}>
              <span className={cn('rounded-full', m.estado === 'atendendo' && 'ring-2 ring-coral ring-offset-2 ring-offset-tile')}>
                <Avatar nome={m.nome} tamanho={36} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-semibold text-ink">{m.nome}</b>
                <span className="block truncate text-[12.5px] text-ink-2">{m.texto}</span>
              </div>
            </li>
          ))}
        </ul>
      </Tile>
    </section>
  )
}

const LIMITE_LACUNAS = 4

export function Oportunidades({ hoje }: { hoje: Hoje }) {
  const mostradas = hoje.lacunas.slice(0, LIMITE_LACUNAS)
  return (
    <section aria-labelledby="trilho-oportunidades">
      <h3 id="trilho-oportunidades" className={titulo}>Oportunidades</h3>
      {mostradas.length === 0 ? (
        <Tile className="text-[13.5px] text-ink-2">Sem horários livres daqui pra frente.</Tile>
      ) : (
        <Tile className="p-0">
          <ul>
            {mostradas.map((l, indice) => (
              <li key={`${l.profissional.id}-${l.inicio}-${indice}`} className="flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-purple-50 text-purple-d">
                  <SparklesIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[14px] font-semibold text-ink">
                    {primeiroNome(l.profissional.nome)} · {horaDe(l.inicio)}–{horaDe(l.fim)}
                  </b>
                  <span className="text-[12.5px] text-ink-2">{duracaoTexto(l.minutos)} livres</span>
                </div>
                <Link
                  href="/agenda"
                  aria-label={`Encaixar com ${l.profissional.nome} às ${horaDe(l.inicio)}`}
                  className={cn('inline-flex min-h-11 items-center rounded-full bg-action px-4 text-[13px] font-semibold text-white hover:bg-action-h md:min-h-9', focusRing)}
                >
                  Encaixar
                </Link>
              </li>
            ))}
          </ul>
        </Tile>
      )}
    </section>
  )
}

export function Amanha({ hoje }: { hoje: Hoje }) {
  const { amanha } = hoje
  const detalhe = [
    amanha.primeiro ? `primeiro às ${horaDe(amanha.primeiro)}` : null,
    ...amanha.porProfissional.map((p) => `${primeiroNome(p.profissional.nome)} ${p.total}`),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Link
      href="/agenda"
      data-slot="inicio-amanha"
      className={cn('block rounded-tile bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none', focusRing)}
    >
      <span className="block text-[12.5px] text-ink-2">Amanhã · {diaDaSemanaENumero(somarDias(hoje.data, 1))}</span>
      <b className="mt-0.5 block text-[16px] font-semibold text-ink">
        {amanha.total} {plural(amanha.total, 'atendimento', 'atendimentos')}
      </b>
      {detalhe ? <span className="mt-0.5 block text-[12.5px] text-ink-2">{detalhe}</span> : null}
    </Link>
  )
}
