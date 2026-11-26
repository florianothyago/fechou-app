'use client'

import * as React from 'react'
import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useSensor, useSensors, type DragEndEvent, type KeyboardCoordinateGetter } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { CheckIcon, PlusIcon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { primeiroNome } from '@/features/shared/formato'
import { cn } from '@/lib/utils'
import type { Grade } from '../api/grade-contract'
import type { Balcao } from '../api/agenda-contract'
import {
  PX_POR_HORA, PX_POR_PASSO, blocosDa, calcularDestino, duracaoCurta, faixaTexto, faixasLivresDe, faixasLivresLocais, hm, ocupaHorario, paraMinutos, podeRemarcar,
  type BlocoDoDia, type FaixaLivre,
} from '../model/agenda-model'

export interface SoltarEm {
  bloco: BlocoDoDia
  destino: { profissionalId: string; data: string; hora: string }
}

interface Props {
  grade: Grade
  balcao: Balcao | null
  agoraMin: number | null
  onAbrir: (b: BlocoDoDia) => void
  onEncaixar: (faixa: FaixaLivre) => void
  /** O arraste só propõe: quem recebe abre a confirmação. */
  onSoltar: (s: SoltarEm) => void
}

const ANUNCIOS = {
  onDragStart: ({ active }: { active: { id: string | number } }) => `Atendimento ${active.id} pego. Use as setas para escolher horário e profissional; Espaço solta, Esc cancela.`,
  onDragOver: () => undefined,
  onDragEnd: () => 'Atendimento solto. Confirme a remarcação no painel.',
  onDragCancel: () => 'Remarcação cancelada. Nada mudou.',
}

const COLOR: Record<string, string> = {
  agendado: '#B9B6AF',
  confirmado: '#907AD6',
  em_atendimento: '#F28482',
  atendimento: '#F28482',
  finalizado: '#2E9E6A',
  concluido: '#2E9E6A',
  cancelado: '#B9B6AF',
  falta: '#C9831A',
  no_show: '#C9831A',
  nao_compareceu: '#C9831A',
  bloqueado: '#B9B6AF',
  bloqueio: '#B9B6AF',
}

/**
 * Cancelado ou falta sobre um horário livre vira faixa estreita na borda direita (decisão de Thyago, 2026-11-18):
 * a recepção ainda vê o cancelado, e o "livres" fica legível. Sem livre embaixo, segue apagado na largura toda (lab).
 */
export function cancelamentoSobreLivre(b: Pick<BlocoDoDia, 'situacao' | 'inicio' | 'fim'>, faixas: readonly { inicio: number; fim: number }[]): boolean {
  const apagado = b.situacao === 'cancelado' || b.situacao === 'nao_compareceu'
  return apagado && faixas.some((f) => f.inicio < b.fim && b.inicio < f.fim)
}

function BlocoArrastavel({ b, colunaIdx, y, onAbrir, estreito = false }: { b: BlocoDoDia; colunaIdx: number; y: (m: number) => number; onAbrir: (b: BlocoDoDia) => void; estreito?: boolean }) {
  const arrasta = podeRemarcar(b.status)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: b.id, data: { bloco: b, colunaIdx }, disabled: !arrasta })
  const altura = y(b.fim) - y(b.inicio) - 4
  const curto = altura < 48
  const bloqueado = b.situacao === 'bloqueado'
  const apagado = b.situacao === 'cancelado' || b.situacao === 'nao_compareceu'
  const confirmado = b.status === 'confirmado'
  const cor = COLOR[b.status] ?? COLOR[b.situacao] ?? '#B9B6AF'

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...(arrasta ? attributes : {})}
      {...(arrasta ? listeners : {})}
      aria-roledescription={arrasta ? 'atendimento que pode ser remarcado' : undefined}
      aria-label={`${bloqueado ? 'Horário bloqueado' : b.cliente}, ${faixaTexto(b.inicio, b.fim)}${bloqueado ? '' : `, ${b.servico}`}${arrasta ? '. Espaço pega para remarcar, Enter abre.' : ''}`}
      onClick={() => onAbrir(b)}
      data-slot="agenda-bloco"
      data-situacao={b.situacao}
      data-estreito={estreito || undefined}
      title={estreito ? `${b.cliente} · ${faixaTexto(b.inicio, b.fim)} · ${b.situacao === 'cancelado' ? 'cancelado' : 'não veio'}` : undefined}
      data-dragging={isDragging || undefined}
      style={{
        top: y(b.inicio) + 2,
        height: altura,
        transform: CSS.Translate.toString(transform),
        width: estreito ? 14 : 'calc(100% - 10px)',
        ...(estreito ? { background: `repeating-linear-gradient(135deg, ${cor} 0 4px, transparent 4px 8px)` } : {}),
      }}
      className={cn(
        estreito ? 'right-1.5 z-10 !px-0 !py-0' : 'left-1.5',
        'absolute touch-none overflow-hidden rounded-[16px] text-left transition-all motion-reduce:transition-none',
        estreito
          ? 'ring-1 ring-inset ring-ink/15'
          : bloqueado
          ? 'bg-[repeating-linear-gradient(135deg,rgba(120,120,128,0.08)_0_6px,rgba(120,120,128,0.03)_6px_12px)] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)] px-3.5 py-2'
          : 'bg-white/95 shadow-sm ring-1 ring-inset ring-black/5 hover:-translate-y-px hover:shadow-md pl-4 pr-3 py-2',
        apagado && !estreito && 'opacity-55 [&_b]:line-through',
        curto && 'flex items-center gap-2 py-1 [&>*]:truncate',
        isDragging && 'z-30 cursor-grabbing shadow-2xl ring-2 ring-purple',
        focusRing,
      )}
    >
      {estreito ? null : (<>
      {!bloqueado && (
        <span
          className="absolute left-[5px] top-[7px] bottom-[7px] w-[3px] rounded-full"
          style={{ backgroundColor: cor }}
          aria-hidden="true"
        />
      )}
      <b className="block truncate text-body-sm font-semibold text-ink leading-tight">
        {bloqueado ? (b.observacoes && b.observacoes !== 'Bloqueio de Horario' ? b.observacoes : 'Bloqueado') : b.cliente}
      </b>
      <span className="block truncate text-caption text-ink-3">
        {faixaTexto(b.inicio, b.fim)}
        {bloqueado ? '' : ` · ${[b.servico, ...b.adicionais].join(' + ')}`}
      </span>
      {confirmado && !curto && altura >= 64 ? (
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-purple/12 px-2 py-0.5 text-micro font-semibold text-[#7B63C7]">
          <CheckIcon className="size-3" aria-hidden="true" />
          Confirmado
        </span>
      ) : null}
      </>)}
    </button>
  )
}

/**
 * Grade do dia em colunas por profissional (lab `desk-06`). Livre vira "+ 13:00 · 30 min livres" (encaixe);
 * atendimento ainda não iniciado arrasta com mouse ou teclado (dnd-kit) e SÓ propõe: a gravação é do painel de confirmação.
 */
export function GradeDoDia({ grade, balcao, agoraMin, onAbrir, onEncaixar, onSoltar }: Props) {
  const abertura = paraMinutos(grade.horaAbertura)
  const fechamento = paraMinutos(grade.horaFechamento)
  const h0 = Math.floor(abertura / 60)
  const h1 = Math.ceil(fechamento / 60)
  const y = React.useCallback((min: number) => ((min - h0 * 60) / 60) * PX_POR_HORA, [h0])
  const [largura, setLargura] = React.useState(0)
  const primeiraColuna = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const el = primeiraColuna.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = () => setLargura(el.getBoundingClientRect().width)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [grade.profissionais.length])

  const profs = grade.profissionais
  const todosBlocos = React.useMemo(() => profs.flatMap(blocosDa), [profs])
  const ehHoje = balcao?.data === grade.dataISO

  const coordenadas = React.useMemo<KeyboardCoordinateGetter>(
    () => (event, { currentCoordinates }) => {
      const passoX = largura > 0 ? largura : 240
      switch (event.code) {
        case 'ArrowDown': event.preventDefault(); return { ...currentCoordinates, y: currentCoordinates.y + PX_POR_PASSO }
        case 'ArrowUp': event.preventDefault(); return { ...currentCoordinates, y: currentCoordinates.y - PX_POR_PASSO }
        case 'ArrowRight': event.preventDefault(); return { ...currentCoordinates, x: currentCoordinates.x + passoX }
        case 'ArrowLeft': event.preventDefault(); return { ...currentCoordinates, x: currentCoordinates.x - passoX }
        default: return undefined
      }
    },
    [largura],
  )
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Espaço pega e solta; Enter continua abrindo o atendimento (clique do botão).
    useSensor(KeyboardSensor, { coordinateGetter: coordenadas, keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] } }),
  )

  const aoSoltar = (e: DragEndEvent) => {
    const bloco = e.active.data.current?.bloco as BlocoDoDia | undefined
    const colunaIdx = e.active.data.current?.colunaIdx as number | undefined
    if (!bloco || colunaIdx === undefined) return
    const destino = calcularDestino({
      origem: { colunaIdx, inicio: bloco.inicio, duracao: bloco.fim - bloco.inicio },
      deltaX: e.delta.x,
      deltaY: e.delta.y,
      larguraColuna: largura,
      totalColunas: profs.length,
      abertura,
      fechamento,
    })
    if (destino.colunaIdx === colunaIdx && destino.inicio === bloco.inicio) return
    onSoltar({ bloco, destino: { profissionalId: profs[destino.colunaIdx].profissionalId, data: grade.dataISO, hora: hm(destino.inicio) } })
  }

  return (
    <DndContext
      sensors={sensores}
      onDragEnd={aoSoltar}
      accessibility={{
        announcements: ANUNCIOS,
        screenReaderInstructions: { draggable: 'Para remarcar, pegue o atendimento com Espaço, mova com as setas e solte com Espaço. Um painel pede a confirmação antes de gravar.' },
      }}
    >
      <div data-slot="agenda-grade" className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel bg-white/70 shadow-lift ring-1 ring-inset ring-white/60 backdrop-blur-md">
        <div className="w-full">
          <div className="grid border-b border-black/5 bg-white/30 backdrop-blur-sm shadow-[inset_0_-0.5px_0_rgba(0,0,0,0.06)] gap-x-2 pr-3" style={{ gridTemplateColumns: `52px repeat(${profs.length}, minmax(0, 1fr))` }}>
            <span />
            {profs.map((p) => {
              const doDia = p.agendamentos.filter((a) => ocupaHorario(a.status)).length
              const emAtendimento = p.agendamentos.some((a) => a.status === 'em_atendimento')
              const situacao = balcao?.equipe?.find((m) => m.profissional.id === p.profissionalId)?.status
              const livre = !emAtendimento && situacao !== 'atendendo'
              const atendendo = emAtendimento || situacao === 'atendendo'
              return (
                <div key={p.profissionalId} className="flex items-center gap-2.5 px-3 py-2.5">
                  <Avatar nome={p.nome} tamanho={30} />
                  <div className="min-w-0">
                    <b className="block truncate text-body font-semibold text-ink leading-tight">{primeiroNome(p.nome)}</b>
                    <span className="block truncate text-caption text-ink-3">
                      {/* Lab mostra a especialidade aqui; o vínculo (comissionada…) empurrava "livre agora" para fora. */}
                      {doDia} atend.{ehHoje ? (
                        <> · <i className={cn('not-italic font-medium', livre ? 'text-green-ink' : atendendo ? 'text-coral-ink' : 'text-ink-3')}>{livre ? 'livre agora' : atendendo ? 'atendendo' : 'ocupada'}</i></>
                      ) : null}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="relative flex-1 overflow-y-auto pr-3 pb-3">
            <div className="relative grid gap-x-2" style={{ gridTemplateColumns: `52px repeat(${profs.length}, minmax(0, 1fr))`, height: (h1 - h0) * PX_POR_HORA }}>
              <div className="relative select-none" aria-hidden="true">
                {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
                  // Some a hora cheia que encostaria no rótulo da linha "agora" (ex.: 13:00 sob 13:09).
                  ehHoje && agoraMin !== null && Math.abs(agoraMin - (h0 + i) * 60) < 15 ? null :
                  <span key={i} className="absolute right-2 -translate-y-1/2 text-micro tabular-nums text-ink-3" style={{ top: i * PX_POR_HORA }}>
                    {String(h0 + i).padStart(2, '0')}:00
                  </span>
                ))}
              </div>
              {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
                <div key={i} aria-hidden="true" className="absolute left-[52px] right-0 h-[0.5px] bg-black/6 pointer-events-none" style={{ top: i * PX_POR_HORA }} />
              ))}
              {profs.map((p, idx) => {
                const blocos = todosBlocos.filter((b) => b.profissionalId === p.profissionalId)
                const faixas = balcao && balcao.data === grade.dataISO ? faixasLivresDe(balcao.lacunas, p.profissionalId, grade.dataISO) : faixasLivresLocais(todosBlocos, p.profissionalId, abertura, fechamento, ehHoje && agoraMin !== null ? agoraMin : 0)
                return (
                  <div key={p.profissionalId} ref={idx === 0 ? primeiraColuna : undefined} data-slot="agenda-coluna" data-profissional={p.profissionalId} className="relative">
                    {faixas.map((f) => (
                      <button
                        key={`livre-${f.inicio}`}
                        type="button"
                        data-slot="agenda-livre"
                        onClick={() => onEncaixar(f)}
                        aria-label={`${primeiroNome(p.nome)}, livre das ${hm(f.inicio)} às ${hm(f.fim)}. Encaixar.`}
                        className={cn(
                          'absolute left-1 right-1 flex items-start gap-1 rounded-[14px] border-[1.5px] border-dashed border-purple/35 bg-purple/4 px-2.5 py-1.5 text-left text-meta font-medium text-[#7B63C7] opacity-80 transition hover:bg-purple/10 hover:opacity-100',
                          focusRing
                        )}
                        style={{ top: y(f.inicio) + 2, height: y(f.fim) - y(f.inicio) - 4 }}
                      >
                        <PlusIcon className="mt-0.5 size-3.5 shrink-0 text-[#7B63C7]" aria-hidden="true" />
                        {hm(f.inicio)} · {duracaoCurta(f.fim - f.inicio)} livres
                      </button>
                    ))}
                    {blocos.map((b) => (
                      <BlocoArrastavel key={b.id} b={b} colunaIdx={idx} y={y} onAbrir={onAbrir} estreito={cancelamentoSobreLivre(b, faixas)} />
                    ))}
                  </div>
                )
              })}
              {ehHoje && agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
                <div data-slot="agenda-agora" aria-label={`Agora, ${hm(agoraMin)}`} className="pointer-events-none absolute left-[46px] right-0 h-[2px] bg-coral z-20" style={{ top: y(agoraMin) }}>
                  <span className="absolute -left-11 -top-2 text-[10.5px] font-bold text-[#E06765] bg-white/90 px-1 rounded tabular-nums shadow-xs">
                    {hm(agoraMin)}
                  </span>
                  <span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-coral ring-4 ring-coral/25" />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </DndContext>
  )
}
