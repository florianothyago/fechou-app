import * as React from 'react'
import { ArrowDownRightIcon, ArrowUpRightIcon } from 'lucide-react'

import { Tile } from '@/components/v3'
import { cn } from '@/lib/utils'
import type { Variacao } from '../model/visao-geral'

/** Selo de variação: seta e texto, não só cor (C8). */
export function Delta({ variacao, claro = false }: { variacao: Variacao; claro?: boolean }) {
  const { texto, tom, direcao } = variacao
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-caption font-bold',
        claro
          ? 'bg-white/20 text-white'
          : tom === 'positivo'
            ? 'bg-green-50 text-green'
            : tom === 'negativo'
              ? 'bg-red-50 text-red'
              : 'bg-tile-2 text-ink-2',
      )}
    >
      {direcao === 'alta' && <ArrowUpRightIcon className="size-3" aria-hidden="true" />}
      {direcao === 'queda' && <ArrowDownRightIcon className="size-3" aria-hidden="true" />}
      {direcao && <span className="sr-only">{direcao === 'alta' ? 'alta de' : 'queda de'}</span>}
      {texto}
    </span>
  )
}

export function StatTile({
  icone,
  label,
  valor,
  variacao,
  comparacao,
  negativo = false,
}: {
  icone: React.ReactNode
  label: string
  valor: string
  variacao?: Variacao
  comparacao?: string
  negativo?: boolean
}) {
  return (
    <Tile className="flex min-w-0 flex-col gap-1 overflow-hidden rounded-panel bg-tile/95 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
      <div className="flex items-center gap-2">
        <span className="grid size-7 flex-none place-items-center rounded-lg bg-purple-50 text-purple-d">{icone}</span>
        <span className="text-label font-medium text-ink-2">{label}</span>
      </div>
      <b title={valor} className={cn('mt-2 truncate text-display-sm leading-tight font-semibold tracking-tight', negativo ? 'text-red' : 'text-ink')}>
        {valor}
      </b>
      {variacao && (
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-caption">
          <Delta variacao={variacao} />
          {variacao.direcao !== null || variacao.texto === '0%' ? <span className="text-ink-2">{comparacao}</span> : null}
        </div>
      )}
    </Tile>
  )
}

export function CardCabecalho({
  icone,
  titulo,
  subtitulo,
  direita,
}: {
  icone: React.ReactNode
  titulo: string
  subtitulo?: string
  direita?: React.ReactNode
}) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-7 flex-none place-items-center rounded-lg bg-purple-50 text-purple-d">{icone}</span>
        <div className="flex min-w-0 flex-col">
          <h3 className="m-0 truncate text-title-sm font-semibold tracking-tight text-ink">{titulo}</h3>
          {subtitulo && <span className="truncate text-meta text-ink-2">{subtitulo}</span>}
        </div>
      </div>
      {direita}
    </div>
  )
}

export function SecaoSeparador({ titulo }: { titulo: string }) {
  return (
    <div className="my-2 mt-4 flex items-center gap-3">
      <span className="whitespace-nowrap text-caption font-bold tracking-widest text-ink-2 uppercase">{titulo}</span>
      <i className="h-px flex-1 bg-hair" />
    </div>
  )
}

/** Texto de vazio dentro de um cartão. */
export function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="m-0 py-6 text-center text-body-sm text-ink-2">{children}</p>
}

export function RingGauge({ pct, label, sz = 54 }: { pct: number; label: string; sz?: number }) {
  const r = sz / 2 - 5
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg width={sz} height={sz} viewBox={`0 0 ${sz} ${sz}`} className="overflow-visible" role="img" aria-label={`${label}: ${v}%`}>
        <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke="var(--purple-100)" strokeWidth="6" />
        <circle
          cx={sz / 2}
          cy={sz / 2}
          r={r}
          fill="none"
          stroke="var(--purple-d)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`}
          transform={`rotate(-90 ${sz / 2} ${sz / 2})`}
        />
        <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="fill-ink text-meta font-bold">
          {v}%
        </text>
      </svg>
      <span className="text-micro leading-tight text-ink-2">{label}</span>
    </div>
  )
}
