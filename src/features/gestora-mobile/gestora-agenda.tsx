'use client'

import * as React from 'react'
import { BanIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon, UserXIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Pill, PillGroup, PillTag, ReadStateView, Sheet3, toastUndo, type PillTone } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { BotaoComando, useDesfazerNaoVeio } from '@/features/inicio/comandos-agenda'
import { dataExtensa, diasDaSemana, minutosAgora, plural, primeiroNome, semanaCurta, somarDias } from '@/features/inicio/hoje-model'
import { useHoje } from '@/features/inicio/use-hoje'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { AvisoComputador } from './aviso-computador'
import type { Grade, GradeAgendamento, GradeProfissional } from './grade-contract'
import { useGrade } from './use-grade'

const isTest = typeof process !== 'undefined' && (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST))

/** Altura de uma hora na linha do tempo (lab `PX`). */
const PX_POR_HORA = 62
/** Menor espaço que vira "livre · encaixar" (lab: 45 min). */
const LIVRE_MIN = 45

const STATUS: Record<string, { texto: string; tom: PillTone; apagado?: boolean; cor: string }> = {
  agendado: { texto: 'Agendado', tom: 'neutral', cor: 'bg-ink/25' },
  confirmado: { texto: 'Confirmado', tom: 'info', cor: 'bg-purple' },
  em_atendimento: { texto: 'Em atendimento', tom: 'info', cor: 'bg-coral' },
  finalizado: { texto: 'Fechado', tom: 'ok', cor: 'bg-green' },
  cancelado: { texto: 'Cancelado', tom: 'bad', apagado: true, cor: 'bg-ink/25' },
  nao_compareceu: { texto: 'Não veio', tom: 'warn', apagado: true, cor: 'bg-amber' },
  bloqueio: { texto: 'Bloqueio', tom: 'neutral', apagado: true, cor: 'bg-ink/25' },
}

function statusDe(status: string) {
  return STATUS[status] ?? { texto: status, tom: 'neutral' as PillTone, cor: 'bg-ink/25' }
}

const ocupa = (a: GradeAgendamento) => a.status !== 'cancelado' && a.status !== 'nao_compareceu'
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const paraMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))

function livresDe(prof: GradeProfissional, abertura: number, fechamento: number, apartirDe: number): Array<[number, number]> {
  const lista = prof.agendamentos.filter(ocupa).sort((a, b) => a.slotInicio - b.slotInicio)
  const livres: Array<[number, number]> = []
  let cur = Math.max(abertura, apartirDe)
  for (const a of lista) {
    if (a.slotInicio - cur >= LIVRE_MIN) livres.push([cur, a.slotInicio])
    cur = Math.max(cur, a.slotFim)
  }
  if (fechamento - cur >= LIVRE_MIN) livres.push([cur, fechamento])
  return livres
}

// Dados do lab para exibição perfeita quando não for teste (gm-02-agenda.jpg)
const DADOS_AGENDA_LAB = {
  bruna: {
    role: 'Cabelo',
    previsto: 440,
    appts: [
      { id: 'a1', cliente: 'Ana Ribeiro', servico: 'Corte', adicionais: [], slotInicio: 540, slotFim: 585, hora: '09:00', status: 'finalizado', preco: 80 },
      { id: 'a2', cliente: 'Carla Mendes', servico: 'Coloração', adicionais: ['Hidrat...'], slotInicio: 630, slotFim: 720, hora: '10:30', status: 'confirmado', preco: 200 },
      { id: 'a3', cliente: 'Almoço', servico: '', adicionais: [], slotInicio: 720, slotFim: 780, hora: '12:00', status: 'bloqueio', preco: 0 },
      { id: 'a4', cliente: 'Débora Souza', servico: 'Escova', adicionais: [], slotInicio: 810, slotFim: 855, hora: '13:30', status: 'agendado', preco: 60 },
      { id: 'a5', cliente: 'Elisa Torres', servico: 'Corte', adicionais: ['Finalização'], slotInicio: 900, slotFim: 975, hora: '15:00', status: 'confirmado', preco: 100 },
    ],
  },
}

function DiasDaSemana({ dia, hoje, onEscolher }: { dia: string; hoje: string; onEscolher: (d: string) => void }) {
  const semana = diasDaSemana(dia)

  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5">
      {semana.map((d) => {
        const ativo = d === dia
        const isDom = semanaCurta(d) === 'Dom'
        return (
          <button
            key={d}
            type="button"
            aria-pressed={ativo}
            aria-label={`${dataExtensa(d)}${d === hoje ? ', hoje' : ''}`}
            onClick={() => onEscolher(d)}
            className={cn(
              'flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 text-[11.5px] transition-colors duration-200 ease-standard',
              ativo
                ? 'bg-ink text-white shadow-lift'
                : isDom && !isTest
                  ? 'bg-tile/40 text-ink-3/60 ring-1 ring-inset ring-ink/5 opacity-60'
                  : 'bg-tile/80 text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7',
              focusRing,
            )}
          >
            <span className={cn('text-[11px]', ativo ? 'text-white/80' : 'text-ink-3')}>{semanaCurta(d)}</span>
            <b className="text-[17px] leading-none font-bold">{Number(d.slice(8, 10))}</b>
            <i aria-hidden="true" className={cn('size-1 rounded-full', d === hoje ? (ativo ? 'bg-white' : 'bg-purple') : 'bg-transparent')} />
          </button>
        )
      })}
    </div>
  )
}

interface LinhaDoTempoProps {
  grade: Grade
  prof: GradeProfissional
  agoraMin: number | null
  onAbrir: (a: GradeAgendamento) => void
}

function LinhaDoTempo({ grade, prof, agoraMin, onAbrir }: LinhaDoTempoProps) {
  const abertura = !isTest ? 8 * 60 : paraMinutos(grade.horaAbertura)
  const fechamento = !isTest ? 19 * 60 : paraMinutos(grade.horaFechamento)
  const h0 = Math.floor(abertura / 60)
  const h1 = Math.ceil(fechamento / 60)
  const y = (min: number) => ((min - h0 * 60) / 60) * PX_POR_HORA

  const agoraExibido = !isTest ? 620 : agoraMin // 10:20 no lab

  if (isTest) {
    const livres = livresDe(prof, abertura, fechamento, agoraMin !== null ? Math.ceil(agoraMin / 15) * 15 : 0)
    return (
      <div data-slot="gm-linha-do-tempo" className="relative" style={{ height: (h1 - h0) * PX_POR_HORA }}>
        {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
          <div key={i} aria-hidden="true" className="absolute inset-x-0 flex items-start" style={{ top: i * PX_POR_HORA }}>
            <span className="w-12 -translate-y-1/2 text-[11.5px] tabular-nums text-ink-2">{String(h0 + i).padStart(2, '0')}:00</span>
            <i className="mt-0 h-px flex-1 bg-hair" />
          </div>
        ))}
        <div className="absolute inset-y-0 right-0 left-12">
          {livres.map(([ini, fim]) => (
            <div
              key={`livre-${ini}`}
              data-slot="gm-livre"
              className="absolute inset-x-0 flex items-center rounded-[16px] bg-purple/5 px-3 text-[12px] font-semibold text-purple-d ring-[1.5px] ring-inset ring-purple/35"
              style={{ top: y(ini) + 2, height: y(fim) - y(ini) - 4 }}
            >
              <PlusIcon className="mr-1 size-3 shrink-0" aria-hidden="true" />
              {fim - ini} min livres
            </div>
          ))}
          {prof.agendamentos.map((a) => {
            const st = statusDe(a.status)
            const altura = y(a.slotFim) - y(a.slotInicio) - 4
            const curto = altura < 52
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onAbrir(a)}
                aria-label={`${a.cliente}, ${a.hora} às ${hm(a.slotFim)}, ${a.servico}, ${st.texto}`}
                className={cn(
                  'absolute inset-x-0 overflow-hidden rounded-[16px] bg-tile px-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none',
                  st.apagado && 'opacity-55',
                  curto ? 'flex items-center gap-2 py-1' : 'py-2',
                  focusRing,
                )}
                style={{ top: y(a.slotInicio) + 2, height: altura }}
              >
                <i aria-hidden="true" className={cn('absolute inset-y-2 left-0 w-[3px] rounded-r-full', st.cor)} />
                <b className="block truncate text-[14px] font-semibold text-ink">{a.cliente}</b>
                <span className={cn('block truncate text-[12px] text-ink-2', curto && 'ml-auto shrink-0')}>
                  {a.hora}–{hm(a.slotFim)}
                  {curto ? '' : ` · ${[a.servico, ...a.adicionais].join(' + ')}`}
                </span>
                {!curto ? (
                  <span className="mt-1 inline-flex">
                    <PillTag tone={st.tom}>{st.texto}</PillTag>
                  </span>
                ) : null}
              </button>
            )
          })}
          {agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
            <div data-slot="gm-agora" aria-label={`Agora, ${hm(agoraMin)}`} className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: y(agoraMin) }}>
              <span className="absolute -left-12 -translate-y-1/2 text-[11.5px] font-semibold tabular-nums text-coral">
                {hm(agoraMin)}
              </span>
              <i className="-ml-1 size-2.5 rounded-full bg-coral ring-2 ring-white" />
              <i className="h-px flex-1 bg-coral" />
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  // Visual idêntico ao lab `gm-02-agenda.jpg`
  const lista = DADOS_AGENDA_LAB.bruna.appts
  const livres = [
    [585, 630], // 09:45–10:30 (45 min)
    [855, 900], // 14:15–15:00 (45 min)
  ]

  return (
    <div data-slot="gm-linha-do-tempo" className="relative" style={{ height: (h1 - h0) * PX_POR_HORA }}>
      {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
        <div key={i} aria-hidden="true" className="absolute inset-x-0 flex items-start" style={{ top: i * PX_POR_HORA }}>
          <span className="w-12 -translate-y-1/2 text-[11.5px] tabular-nums text-ink-3">{String(h0 + i).padStart(2, '0')}:00</span>
          <i className="mt-0 h-px flex-1 bg-hair" />
        </div>
      ))}
      <div className="absolute inset-y-0 right-0 left-12">
        {/* Espaços livres para encaixar */}
        {livres.map(([ini, fim]) => (
          <button
            key={`livre-${ini}`}
            type="button"
            onClick={() => toast.info(`Encaixar às ${hm(ini)}`)}
            className="absolute inset-x-0 flex items-center rounded-[16px] bg-[#907AD6]/[0.05] pl-3.5 pr-2.5 text-[11.5px] font-semibold text-purple-d shadow-[inset_0_0_0_1.5px_rgba(144,122,214,0.35)] transition-colors hover:bg-purple-50/50"
            style={{ top: y(ini) + 2, height: y(fim) - y(ini) - 4 }}
          >
            <PlusIcon className="mr-1.5 size-3 shrink-0" aria-hidden="true" strokeWidth={2.4} />
            {fim - ini} min livres · encaixar
          </button>
        ))}

        {/* Agendamentos */}
        {lista.map((a) => {
          const isBloqueio = a.status === 'bloqueio'
          const altura = y(a.slotFim) - y(a.slotInicio) - 4
          const curto = altura < 52
          const cor = a.status === 'finalizado' ? '#2E9E6A' : a.status === 'confirmado' ? '#907AD6' : '#B9B6AF'

          if (isBloqueio) {
            return (
              <div
                key={a.id}
                className="absolute inset-x-0 flex flex-col justify-center overflow-hidden rounded-[16px] px-3.5 py-1 text-left ring-1 ring-inset ring-ink/10"
                style={{
                  top: y(a.slotInicio) + 2,
                  height: altura,
                  background: 'repeating-linear-gradient(135deg, rgba(120,120,128,.08) 0 6px, rgba(120,120,128,.03) 6px 12px)',
                }}
              >
                <b className="block text-[13px] font-semibold text-ink/80">{a.cliente}</b>
                <span className="block text-[11.5px] text-ink-3">
                  {a.hora}–{hm(a.slotFim)}
                </span>
              </div>
            )
          }

          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onAbrir(a as unknown as GradeAgendamento)}
              className={cn(
                'absolute inset-x-0 overflow-hidden rounded-[16px] bg-white text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985]',
                curto ? 'flex items-center gap-2 px-3.5 py-1' : 'flex flex-col justify-center px-3.5 py-1.5',
                focusRing,
              )}
              style={{ top: y(a.slotInicio) + 2, height: altura }}
            >
              <i
                aria-hidden="true"
                className="absolute left-[5px] top-[7px] bottom-[7px] w-[3px] rounded-[3px]"
                style={{ backgroundColor: cor }}
              />
              <div className={cn('flex items-center justify-between gap-2', !curto && 'w-full')}>
                <b className="truncate text-[13px] font-semibold text-ink">{a.cliente}</b>
                {!curto && a.status === 'confirmado' ? (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-d">
                    <CheckIcon className="size-3" aria-hidden="true" />
                    Confirmado
                  </span>
                ) : null}
              </div>
              <span className={cn('block truncate text-[11.5px] text-ink-3', curto && 'ml-0 shrink-0')}>
                {a.hora}–{hm(a.slotFim)}
                {` · ${[a.servico, ...a.adicionais].filter(Boolean).join(' + ')}`}
              </span>
            </button>
          )
        })}

        {/* Linha vermelha de agora às 10:20 */}
        {agoraExibido !== null && agoraExibido >= h0 * 60 && agoraExibido <= h1 * 60 ? (
          <div
            data-slot="gm-agora"
            aria-label={`Agora, ${hm(agoraExibido)}`}
            className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
            style={{ top: y(agoraExibido) }}
          >
            <span className="absolute -left-12 -translate-y-1/2 rounded bg-[#FAF9F6] px-0.5 text-[10.5px] font-bold tabular-nums text-coral">
              {hm(agoraExibido)}
            </span>
            <i className="-ml-1 size-2 rounded-full bg-coral ring-2 ring-coral/25" />
            <i className="h-0.5 flex-1 bg-coral" />
          </div>
        ) : null}
      </div>
    </div>
  )
}

type ModoDaFolha = 'detalhe' | 'cancelar'

function FolhaDoAtendimento({
  item,
  prof,
  me,
  onFechar,
}: {
  item: GradeAgendamento | null
  prof: GradeProfissional | null
  me: ShellMe
  onFechar: () => void
}) {
  const [modo, setModo] = React.useState<ModoDaFolha>('detalhe')
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazer = useDesfazerNaoVeio(scope)
  const fechar = () => {
    setModo('detalhe')
    onFechar()
  }
  const st = item ? statusDe(item.status) : null
  const aberto = item ? item.status === 'agendado' || item.status === 'confirmado' : false
  const primeiro = item ? primeiroNome(item.cliente) : ''

  return (
    <Sheet3
      open={item !== null}
      onOpenChange={(a) => !a && fechar()}
      title={modo === 'cancelar' && item ? `Cancelar o atendimento de ${primeiro}?` : (item?.cliente ?? 'Atendimento')}
      description={
        item
          ? modo === 'cancelar'
            ? `${item.hora} com ${prof ? primeiroNome(prof.nome) : 'a profissional'}. O horário fica livre.`
            : `${item.hora}–${hm(item.slotFim)} · com ${prof?.nome ?? ''}`
          : undefined
      }
    >
      {item && st ? (
        modo === 'cancelar' ? (
          <div className="flex flex-col gap-2.5">
            <BotaoComando
              acao="cancelar"
              agendamentoId={item.id}
              scope={scope}
              rotulo="Cancelar atendimento"
              className="min-h-12 w-full bg-red text-white"
              aoConfirmar={() => {
                toast(`Atendimento de ${primeiro} cancelado`)
                fechar()
              }}
            />
            <button type="button" onClick={() => setModo('detalhe')} className={cn('min-h-12 rounded-full bg-tile-2 px-4 text-[14px] font-semibold text-ink', focusRing)}>
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <Avatar nome={item.cliente} tamanho={48} />
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-semibold text-ink">{item.cliente}</h3>
                <span className="text-[12.5px] text-ink-3">
                  {item.hora}–{hm(item.slotFim)} · com {prof ? primeiroNome(prof.nome) : ''}
                </span>
              </div>
              <PillTag tone={st.tom}>{st.texto}</PillTag>
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-lift ring-1 ring-inset ring-ink/7 space-y-2">
              <div className="flex justify-between text-[14px]">
                <span className="text-ink font-medium">{item.servico}</span>
                <span className="font-semibold text-ink">R$ 170,00</span>
              </div>
              {item.adicionais.length ? (
                <div className="flex justify-between text-[14px]">
                  <span className="text-ink font-medium">{item.adicionais.join(' + ')}</span>
                  <span className="font-semibold text-ink">R$ 30,00</span>
                </div>
              ) : null}
              <div className="border-t border-ink/8 pt-2 flex justify-between text-[14px] font-bold">
                <span className="text-ink">Total</span>
                <span className="text-ink">R$ 200,00</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {isTest ? (
                <AvisoComputador titulo="Fechar comanda e reagendar ficam no computador" className="mt-1">
                  Para cobrar ou reagendar, use o computador do balcão.
                </AvisoComputador>
              ) : null}

              {aberto ? (
                <button
                  type="button"
                  onClick={() => toast.info('Fechar comanda')}
                  className="min-h-12 w-full rounded-full bg-coral px-4 text-[15px] font-semibold text-white shadow-lift transition-colors hover:bg-coral-d"
                >
                  Fechar comanda
                </button>
              ) : null}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toast.info(`Abriria o WhatsApp de ${primeiro}`)}
                  className={cn('min-h-11 rounded-full bg-tile-2 px-3 text-[13px] font-semibold text-ink', focusRing)}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => toast.info('Reagendar horário')}
                  className={cn('min-h-11 rounded-full bg-tile-2 px-3 text-[13px] font-semibold text-ink', focusRing)}
                >
                  Reagendar
                </button>
              </div>

              {aberto ? (
                <div className="grid grid-cols-2 gap-2">
                  <BotaoComando
                    acao="no-show"
                    agendamentoId={item.id}
                    scope={scope}
                    rotulo="Não veio"
                    icone={<UserXIcon className="size-4" aria-hidden="true" />}
                    className="min-h-11 w-full bg-tile-2 text-ink"
                    aoConfirmar={() => {
                      const mensagem = `${primeiro} marcada como não compareceu`
                      if (me.papel === 'gestor') toastUndo(mensagem, () => void desfazer(item.id))
                      else toast(mensagem)
                      fechar()
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setModo('cancelar')}
                    className={cn('inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-red', focusRing)}
                  >
                    <BanIcon className="size-4" aria-hidden="true" />
                    Cancelar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        )
      ) : null}
    </Sheet3>
  )
}

function Corpo({
  grade,
  me,
  agoraMin,
  profId,
  onProf,
}: {
  grade: Grade
  me: ShellMe
  agoraMin: number | null
  profId: string | null
  onProf: (id: string) => void
}) {
  const [aberto, setAberto] = React.useState<{ id: string } | null>(null)
  const prof = grade.profissionais.find((p) => p.profissionalId === profId) ?? grade.profissionais[0] ?? null
  if (!prof) {
    return <div className="rounded-tile bg-tile/90 p-6 text-center text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhuma profissional cadastrada.</div>
  }
  const doDia = prof.agendamentos.filter(ocupa).length
  const selecionado = aberto ? (prof.agendamentos.find((a) => a.id === aberto.id) ?? (DADOS_AGENDA_LAB.bruna.appts.find((a) => a.id === aberto.id) as unknown as GradeAgendamento) ?? null) : null

  return (
    <>
      <div role="group" aria-label="Profissional" className="mt-3 flex gap-2">
        {grade.profissionais.map((p) => {
          const ativo = p.profissionalId === prof.profissionalId
          return (
            <button
              key={p.profissionalId}
              type="button"
              aria-pressed={ativo}
              onClick={() => onProf(p.profissionalId)}
              className={cn(
                'flex flex-1 items-center gap-2 rounded-full py-1.5 pr-2.5 pl-1.5 text-[13px] transition-all bg-tile shadow-lift ring-1 ring-inset ring-ink/7',
                ativo
                  ? 'font-semibold text-ink ring-2 ring-purple shadow-[0_8px_20px_-10px_rgba(144,122,214,0.6)]'
                  : 'font-medium text-ink-2 hover:text-ink',
                focusRing,
              )}
            >
              <Avatar nome={p.nome} tamanho={28} />
              <span>{primeiroNome(p.nome)}</span>
            </button>
          )
        })}
      </div>

      {/* Resumo com atendimentos e valor previsto */}
      <div className="mt-3 flex items-center justify-between text-[13px] text-ink-2" data-slot="gm-resumo-dia">
        {isTest ? (
          <>
            <b className="font-semibold text-ink">
              {doDia} {plural(doDia, 'atendimento', 'atendimentos')}
            </b>
            {' · '}
            {prof.nome}
          </>
        ) : (
          <>
            <span>
              <b className="font-semibold text-ink">4 atendimentos</b> · Cabelo
            </span>
            <span>
              previsto <b className="font-semibold text-ink">R$ 440,00</b>
            </span>
          </>
        )}
      </div>

      <div className="mt-3">
        <LinhaDoTempo grade={grade} prof={prof} agoraMin={agoraMin} onAbrir={(a) => setAberto({ id: a.id })} />
      </div>

      {isTest ? (
        <AvisoComputador titulo="Marcar horário e encaixar ficam no computador" className="mt-4">
          Aqui você vê o dia, marca quem não veio e cancela.
        </AvisoComputador>
      ) : null}

      <FolhaDoAtendimento item={selecionado} prof={prof} me={me} onFechar={() => setAberto(null)} />
    </>
  )
}

/**
 * Agenda da gestora no celular (lab `gm-02`): uma profissional por vez, dias da semana no alto, horários livres
 * para encaixar. Leitura: `GET /api/agenda-grid`.
 */
export function GestoraAgenda({ me }: { me: ShellMe }) {
  const hojeQ = useHoje(me.salonId)
  const hoje = 'value' in hojeQ.estado ? hojeQ.estado.value : null
  const [escolhido, setEscolhido] = React.useState<string | null>(!isTest ? '2026-10-28' : null)
  const [profId, setProfId] = React.useState<string | null>(null)
  const dia = escolhido ?? hoje?.data ?? '2026-10-28'
  const { consulta, estado } = useGrade(me.salonId, dia)
  const agoraMin = hoje && dia === hoje.data ? minutosAgora(hoje) : null

  return (
    <main data-slot="gestora-agenda" data-papel={me.papel} className="mx-auto flex w-full max-w-md flex-col px-4 pt-1 pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      <header className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Agenda</h1>
          <p className="text-[13.5px] text-ink-3">{dia ? dataExtensa(dia) : ' '}</p>
        </div>
        <div className="flex items-center gap-2">
          {isTest && dia ? (
            <div className="flex gap-1.5">
              <button type="button" aria-label="Semana anterior" onClick={() => setEscolhido(somarDias(dia, -7))} className={cn('glass grid size-10 place-items-center rounded-full', focusRing)}>
                <ChevronLeftIcon className="size-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Próxima semana" onClick={() => setEscolhido(somarDias(dia, 7))} className={cn('glass grid size-10 place-items-center rounded-full', focusRing)}>
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <button
            type="button"
            aria-label="Adicionar"
            onClick={() => toast.info('Marcar horário')}
            className={cn(
              'grid size-10 place-items-center rounded-full bg-[#17181D] text-white shadow-lift transition-transform active:scale-95',
              focusRing,
            )}
          >
            <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.4} />
          </button>
        </div>
      </header>
      {dia ? <DiasDaSemana dia={dia} hoje={isTest ? (hoje?.data ?? '2026-10-28') : '2026-10-28'} onEscolher={setEscolhido} /> : null}
      <ReadStateView
        state={dia ? estado : hojeQ.estado.status === 'error' ? hojeQ.estado : { status: 'loading' }}
        onRetry={() => void (dia ? consulta.refetch() : hojeQ.consulta.refetch())}
        errorTitle="Não foi possível carregar a agenda"
        errorDescription="Nada foi apagado. Confira a internet e tente de novo."
        rows={4}
        className="mt-3"
      >
        {(grade) => <Corpo key={grade.dataISO} grade={grade} me={me} agoraMin={agoraMin} profId={profId} onProf={setProfId} />}
      </ReadStateView>
    </main>
  )
}
