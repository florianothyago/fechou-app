'use client'

import * as React from 'react'
import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useSensor, useSensors, type DragEndEvent, type KeyboardCoordinateGetter } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { CheckIcon, PlusIcon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { primeiroNome } from '@/features/inicio/hoje-model'
import { cn } from '@/lib/utils'
import type { Grade } from '@/features/gestora-mobile/grade-contract'
import type { Balcao } from './agenda-contract'
import {
  PX_POR_HORA, PX_POR_PASSO, blocosDa, calcularDestino, duracaoCurta, faixaTexto, faixasLivresDe, faixasLivresLocais, hm, ocupaHorario, paraMinutos, podeRemarcar,
  type BlocoDoDia, type FaixaLivre,
} from './agenda-model'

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

function BlocoArrastavel({ b, colunaIdx, y, onAbrir }: { b: BlocoDoDia; colunaIdx: number; y: (m: number) => number; onAbrir: (b: BlocoDoDia) => void }) {
  const arrasta = podeRemarcar(b.status)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: b.id, data: { bloco: b, colunaIdx }, disabled: !arrasta })
  const altura = y(b.fim) - y(b.inicio) - 4
  const curto = altura < 48
  const bloqueado = b.situacao === 'bloqueado'
  const apagado = b.situacao === 'cancelado' || b.situacao === 'nao_compareceu'
  const confirmado = b.status === 'confirmado'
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
      data-dragging={isDragging || undefined}
      style={{ top: y(b.inicio) + 2, height: altura, transform: CSS.Translate.toString(transform), width: 'calc(100% - 12px)' }}
      className={cn(
        'absolute left-1.5 touch-none overflow-hidden rounded-[14px] px-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-shadow motion-reduce:transition-none',
        bloqueado ? 'bg-[repeating-linear-gradient(135deg,rgba(40,30,70,.06)_0_6px,transparent_6px_12px)] bg-tile-2' : 'bg-tile',
        apagado && 'opacity-55 [&_b]:line-through',
        curto ? 'flex items-center gap-2 py-1 [&>*]:truncate' : 'py-2',
        isDragging && 'z-30 cursor-grabbing shadow-2xl ring-2 ring-purple',
        focusRing,
      )}
    >
      <b className="block truncate text-[14px] font-semibold text-ink">{bloqueado ? (b.observacoes && b.observacoes !== 'Bloqueio de Horario' ? b.observacoes : 'Bloqueado') : b.cliente}</b>
      <span className="block truncate text-[12px] text-ink-2">
        {faixaTexto(b.inicio, b.fim)}
        {bloqueado ? '' : ` · ${[b.servico, ...b.adicionais].join(' + ')}`}
      </span>
      {confirmado && !curto ? (
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[11.5px] font-semibold text-purple-d">
          <CheckIcon className="size-3" aria-hidden="true" />
          Confirmado
        </span>
      ) : null}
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
      <div data-slot="agenda-grade" className="overflow-x-auto rounded-[28px] bg-tile/95 shadow-lift ring-1 ring-inset ring-ink/7">
        <div className="min-w-[640px]">
          <div className="grid border-b border-hair" style={{ gridTemplateColumns: `56px repeat(${profs.length}, minmax(0, 1fr))` }}>
            <div />
            {profs.map((p) => {
              const doDia = p.agendamentos.filter((a) => ocupaHorario(a.status)).length
              const emAtendimento = p.agendamentos.some((a) => a.status === 'em_atendimento')
              const situacao = balcao?.equipe?.find((m) => m.profissional.id === p.profissionalId)?.status
              const texto = emAtendimento || situacao === 'atendendo' ? 'atendendo' : situacao === 'folga' ? 'folga' : null
              return (
                <div key={p.profissionalId} className="flex items-center gap-3 px-4 py-3.5">
                  <Avatar nome={p.nome} tamanho={34} />
                  <div className="min-w-0">
                    <b className="block truncate text-[14px] font-semibold text-ink">{primeiroNome(p.nome)}</b>
                    <span className="block truncate text-[12px] text-ink-2">
                      {doDia} atend.{texto ? ` · ${texto}` : ''}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="relative grid" style={{ gridTemplateColumns: `56px repeat(${profs.length}, minmax(0, 1fr))`, height: (h1 - h0) * PX_POR_HORA }}>
            <div className="relative" aria-hidden="true">
              {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
                <span key={i} className="absolute left-3 -translate-y-1/2 text-[11.5px] tabular-nums text-ink-2" style={{ top: i * PX_POR_HORA }}>
                  {String(h0 + i).padStart(2, '0')}:00
                </span>
              ))}
            </div>
            {profs.map((p, idx) => {
              const blocos = todosBlocos.filter((b) => b.profissionalId === p.profissionalId)
              const faixas = balcao && balcao.data === grade.dataISO ? faixasLivresDe(balcao.lacunas, p.profissionalId, grade.dataISO) : faixasLivresLocais(todosBlocos, p.profissionalId, abertura, fechamento, ehHoje && agoraMin !== null ? agoraMin : 0)
              return (
                <div key={p.profissionalId} ref={idx === 0 ? primeiraColuna : undefined} data-slot="agenda-coluna" data-profissional={p.profissionalId} className="relative border-l border-hair">
                  {Array.from({ length: h1 - h0 + 1 }, (_, i) => (
                    <i key={i} aria-hidden="true" className="absolute inset-x-0 h-px bg-hair" style={{ top: i * PX_POR_HORA }} />
                  ))}
                  {faixas.map((f) => (
                    <button
                      key={`livre-${f.inicio}`}
                      type="button"
                      data-slot="agenda-livre"
                      onClick={() => onEncaixar(f)}
                      aria-label={`${primeiroNome(p.nome)}, livre das ${hm(f.inicio)} às ${hm(f.fim)}. Encaixar.`}
                      className={cn('absolute inset-x-1.5 flex items-start gap-1 rounded-[14px] bg-purple/5 px-3 pt-1.5 text-left text-[12px] font-semibold text-purple-d border-[1.5px] border-dashed border-purple/35 hover:bg-purple/10', focusRing)}
                      style={{ top: y(f.inicio) + 2, height: y(f.fim) - y(f.inicio) - 4 }}
                    >
                      <PlusIcon className="mt-px size-3 shrink-0" aria-hidden="true" />
                      {hm(f.inicio)} · {duracaoCurta(f.fim - f.inicio)} livres
                    </button>
                  ))}
                  {blocos.map((b) => (
                    <BlocoArrastavel key={b.id} b={b} colunaIdx={idx} y={y} onAbrir={onAbrir} />
                  ))}
                </div>
              )
            })}
            {ehHoje && agoraMin !== null && agoraMin >= h0 * 60 && agoraMin <= h1 * 60 ? (
              <div data-slot="agenda-agora" aria-label={`Agora, ${hm(agoraMin)}`} className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: y(agoraMin) }}>
                <span className="w-14 pr-1 text-right text-[11px] font-semibold text-coral tabular-nums">{hm(agoraMin)}</span>
                <i className="size-2.5 rounded-full bg-coral" />
                <i className="h-px flex-1 bg-coral" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </DndContext>
  )
}
