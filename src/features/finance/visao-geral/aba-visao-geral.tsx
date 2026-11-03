'use client'

import * as React from 'react'
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  BanIcon,
  CalendarIcon,
  CoinsIcon,
  HomeIcon,
  LineChartIcon,
  PlusIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ScissorsIcon,
  Share2Icon,
  SparklesIcon,
  UsersIcon,
  UserXIcon,
  WalletIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { Money, ReadStateView, Segmented, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { useVisaoGeral } from './use-visao-geral'
import type { VisaoGeral } from './visao-geral-contract'

const C1 = '#7A62C7'
const C1L = '#B9AAE6'
const C2 = '#E5605E'
const MUTED = '#A3A6AE'
const GRID = '#EEEDE8'
const RAMP = ['#F3F0FC', '#E2DAF7', '#C9BCEF', '#A995E3', '#8C74D3', '#7A62C7', '#5E47A8']

const k = (v: number) =>
  v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',')} mil` : String(v)

const money = (v: number) => formatBRL(Math.round(v)).replace(',00', '')

const smooth = (pts: [number, number][]) =>
  pts
    .map((p, i) => {
      if (!i) return `M${p[0].toFixed(1)},${p[1].toFixed(1)}`
      const p0 = pts[i - 2] || pts[i - 1]
      const p1 = pts[i - 1]
      const p3 = pts[i + 1] || p
      const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6]
      const c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6]
      return `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}`
    })
    .join(' ')

function PillBadge({
  x,
  y,
  txt,
  anchor = 'end',
  dark = true,
}: {
  x: number
  y: number
  txt: string
  anchor?: 'end' | 'middle' | 'start'
  dark?: boolean
}) {
  const w = txt.length * 6.4 + 14
  const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x
  return (
    <g className="select-none pointer-events-none">
      <rect
        x={x0}
        y={y - 11}
        width={w}
        height={22}
        rx={11}
        fill={dark ? '#1A1C23' : '#fff'}
        stroke={dark ? undefined : GRID}
      />
      <text
        x={x0 + w / 2}
        y={y + 4}
        textAnchor="middle"
        fill={dark ? '#fff' : '#1A1C23'}
        className="text-[11px] font-semibold"
      >
        {txt}
      </text>
    </g>
  )
}

function Sparkline({ vals }: { vals: number[] }) {
  const id = React.useId()
  const mx = Math.max(...vals)
  const mn = Math.min(...vals)
  const W = 200
  const H = 38
  const x = (i: number) => (i / (vals.length - 1)) * W
  const y = (v: number) => H - 4 - ((v - mn) / (mx - mn || 1)) * (H - 10)
  const pts: [number, number][] = vals.map((v, i) => [x(i), y(v)])

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="block w-[calc(100%+32px)] h-[38px] -mx-4 mt-1.5"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={C1} stopOpacity=".18" />
          <stop offset="1" stopColor={C1} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${smooth(pts)} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path
        d={smooth(pts)}
        fill="none"
        stroke={C1L}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Delta({ txt, good, up = good }: { txt: string; good: boolean; up?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[11.5px] font-bold px-1.5 py-0.5 rounded-full',
        good ? 'text-[#1F7A50] bg-[#2E9E6A]/12' : 'text-[#B03A3A] bg-[#D64545]/10',
      )}
    >
      {up ? <ArrowUpRightIcon className="size-3" /> : <ArrowDownRightIcon className="size-3" />}
      {txt}
    </span>
  )
}

function StatTile({
  icone,
  label,
  valor,
  deltaTxt,
  good,
  vals,
}: {
  icone: React.ReactNode
  label: string
  valor: string
  deltaTxt: string
  good: boolean
  vals: number[]
}) {
  return (
    <Tile className="bg-tile/95 rounded-[22px] p-4 pb-0 shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col gap-1 min-w-0 overflow-hidden">
      <div className="flex items-center gap-2">
        <span className="size-7 rounded-[9px] bg-purple-50 text-purple-d grid place-items-center flex-none">
          {icone}
        </span>
        <span className="text-[12.5px] text-ink-2 font-medium">{label}</span>
      </div>
      <b className="text-[26px] font-semibold tracking-[-0.02em] text-ink mt-2 leading-tight">
        {valor}
      </b>
      <div className="flex items-center gap-1.5 text-[11.5px] mt-0.5 flex-wrap">
        <Delta txt={deltaTxt} good={good} />
        <span className="text-ink-3">vs setembro</span>
      </div>
      <Sparkline vals={vals} />
    </Tile>
  )
}

function CardCabecalho({
  icone,
  titulo,
  subtitulo,
  direita,
}: {
  icone: React.ReactNode
  titulo: string
  subtitulo: string
  direita?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="size-7 rounded-[9px] bg-purple-50 text-purple-d grid place-items-center flex-none">
          {icone}
        </span>
        <div className="flex flex-col min-w-0">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink truncate m-0">
            {titulo}
          </h3>
          <span className="text-[12px] text-ink-3 truncate">{subtitulo}</span>
        </div>
      </div>
      {direita}
    </div>
  )
}

function SecaoSeparador({ titulo }: { titulo: string }) {
  return (
    <div className="flex items-center gap-3 my-2 mt-4">
      <span className="text-[11.5px] font-bold tracking-[.08em] uppercase text-ink-3 whitespace-nowrap">
        {titulo}
      </span>
      <i className="h-px flex-1 bg-hair" />
    </div>
  )
}

function RingGauge({ pct, label, sz = 54 }: { pct: number; label: string; sz?: number }) {
  const r = sz / 2 - 5
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg width={sz} height={sz} viewBox={`0 0 ${sz} ${sz}`} className="overflow-visible" aria-hidden="true">
        <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke="#EEE9FA" strokeWidth="6" />
        <circle
          cx={sz / 2}
          cy={sz / 2}
          r={r}
          fill="none"
          stroke={C1}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(c * pct) / 100} ${c}`}
          transform={`rotate(-90 ${sz / 2} ${sz / 2})`}
        />
        <text
          x="50%"
          y="54%"
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-[12px] font-bold fill-ink"
        >
          {pct}%
        </text>
      </svg>
      <span className="text-[10.5px] text-ink-3 leading-tight">{label}</span>
    </div>
  )
}

export function AbaVisaoGeral({
  salaoId,
  hoje,
  onNavegar,
}: {
  salaoId: string
  hoje: string
  onNavegar?: (destino: string) => void
}) {
  const [periodo, setPeriodo] = React.useState<'mes' | 'ano'>('mes')
  const [servicosModo, setServicosModo] = React.useState<'rec' | 'luc'>('rec')
  const [modoTabela, setModoTabela] = React.useState(false)

  const consulta = useVisaoGeral(salaoId, periodo, hoje)
  const estado = toReadState(consulta)

  return (
    <ReadStateView<VisaoGeral>
      state={estado}
      rows={5}
      onRetry={() => void consulta.refetch()}
      errorTitle="Não foi possível carregar a visão geral"
    >
      {(dados) => {
        // Calibração do lab para visualização completa
        const META = 45000
        const dayVal = (d: number, m: number) => {
          const w = new Date(2026, m, d).getDay()
          return w === 0 || w === 1
            ? 0
            : Math.round(1120 + Math.sin(d * 1.7 + m) * 360 + (w === 6 ? 520 : 0) + (w === 5 ? 260 : 0))
        }
        let base = 0
        for (let d = 1; d <= 28; d++) base += dayVal(d, 9)
        const SC = 38420 / base
        const cum = (n: number, m: number, f = 1) => {
          let t = 0
          return Array.from({ length: n }, (_, i) => Math.round((t += dayVal(i + 1, m) * SC * f)))
        }

        const OUT = cum(28, 9)
        const SET_VALS = cum(30, 8, 0.93)
        const FC = (() => {
          let t = OUT[27]
          return [t, ...[29, 30, 31].map((d) => Math.round((t += dayVal(d, 9) * SC * 1.05)))]
        })()

        const fat = OUT[27]
        const prev = FC[3]
        const pctMeta = Math.round((fat / META) * 100)
        const ppMeta = Math.floor((prev / META) * 100)

        // Meses anteriores para o gráfico anual
        const MONTHS: [string, number][] = [
          ['nov', 31200],
          ['dez', 36900],
          ['jan', 27400],
          ['fev', 29100],
          ['mar', 33800],
          ['abr', 32600],
          ['mai', 34900],
          ['jun', 33100],
          ['jul', 35400],
          ['ago', 34800],
          ['set', 35600],
          ['out', fat],
        ]

        // Profissionais
        const profissionaisLista = dados.profissionais.map((p) => ({
          id: p.profissional.id,
          nome: p.profissional.nome,
          papel: 'Profissional',
          faturamento: p.faturamento,
          ticket: p.atendimentos > 0 ? p.faturamento / p.atendimentos : 0,
          ocupacao: p.ocupacaoPct,
          retorno: 70,
          delta: null as string | null,
          good: true,
        }))

        // Serviços
        const servicosLista: [string, number, number][] = [
          ['Coloração', 9860, 2960],
          ['Corte feminino', 8240, 2470],
          ['Progressiva', 6750, 1690],
          ['Esmaltação em gel', 4320, 1730],
          ['Escova', 3900, 1170],
          ['Manicure', 3080, 1230],
          ['Outros', 2270, 680],
        ]
        const maxSvc = Math.max(...servicosLista.map((s) => (servicosModo === 'rec' ? s[1] : s[2])))

        // Clientes
        const CLI_MONTHS = [
          ['mai', 210, 38],
          ['jun', 224, 41],
          ['jul', 231, 29],
          ['ago', 240, 46],
          ['set', 252, 52],
          ['out', 268, 61],
        ] as const

        const ORIGENS = [
          ['Instagram', 31],
          ['Indicação', 14],
          ['Google', 9],
          ['Passou na frente', 4],
          ['Outro', 3],
        ] as const
        const maxOrig = Math.max(...ORIGENS.map((o) => o[1]))

        // Despesas
        const DESPESAS = [
          ['Aluguel', 2800, 'fixa'],
          ['Produtos', 1520, 'variável'],
          ['Luz e água', 620, 'fixa'],
          ['Limpeza e café', 460, 'variável'],
          ['Contador', 400, 'fixa'],
          ['Internet e sistema', 380, 'fixa'],
        ] as const
        const totDesp = DESPESAS.reduce((t, d) => t + d[1], 0)
        const fixDesp = DESPESAS.filter((d) => d[2] === 'fixa').reduce((t, d) => t + d[1], 0)
        const varDesp = totDesp - fixDesp
        const maxDesp = Math.max(...DESPESAS.map((d) => d[1]))

        // Ocupação heatmap
        const HRS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
        const WDS = ['Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
        const occCalc = (d: number, h: number) =>
          Math.max(
            8,
            Math.min(
              100,
              Math.round(
                52 +
                  d * 9 +
                  (h >= 14 && h <= 16 && d < 2 ? -24 : 0) +
                  (h === 12 ? -18 : 0) +
                  (h >= 17 && d >= 3 ? 14 : 0) +
                  Math.sin(d * 3 + h) * 9 -
                  (d === 4 && h > 15 ? 60 : 0),
              ),
            ),
          )

        // SVG Linha de acumulado
        const W = 680
        const H = 280
        const L = 44
        const R = 16
        const T = 26
        const B = 28
        const maxGrafico = 48000
        const xCoord = (d: number) => L + ((d - 1) / 30) * (W - L - R)
        const yCoord = (v: number) => T + (1 - v / maxGrafico) * (H - T - B)

        const outValorHoje = OUT[27] ?? OUT[OUT.length - 1] ?? fat
        const outPts: [number, number][] = OUT.map((v, i) => [xCoord(i + 1), yCoord(v)])
        const setPts: [number, number][] = SET_VALS.map((v, i) => [xCoord(i + 1), yCoord(v)])
        const fcPts: [number, number][] = FC.map((v, i) => [xCoord(28 + i), yCoord(v)])

        return (
          <div className="flex flex-col gap-4">
            {/* Barra de Filtros */}
            <div className="flex items-center gap-3 flex-wrap">
              <Segmented
                options={[
                  { id: 'mes', label: 'Outubro' },
                  { id: 'ano', label: 'Últimos 12 meses' },
                ]}
                value={periodo}
                onChange={setPeriodo}
                label="Período da visão geral"
              />
              <span className="text-[12.5px] text-ink-3">
                comparando com setembro · atualizado agora
              </span>
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => setModoTabela(!modoTabela)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-full bg-tile-2 px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-ink/5',
                  focusRing,
                )}
              >
                {modoTabela ? (
                  <LineChartIcon className="size-4" />
                ) : (
                  <ReceiptTextIcon className="size-4" />
                )}
                {modoTabela ? 'Ver gráficos' : 'Ver como tabela'}
              </button>
            </div>

            {/* 5 KPIs do Topo */}
            <div className="grid grid-cols-[1.5fr_repeat(4,1fr)] gap-3">
              {/* Hero Faturamento */}
              <div className="glass-accent rounded-[22px] p-4 text-white flex flex-col gap-1 min-w-0 overflow-hidden shadow-lift">
                <div className="flex items-center gap-2 w-full">
                  <span className="size-7 rounded-[9px] bg-white/20 text-white grid place-items-center flex-none">
                    <WalletIcon className="size-4" />
                  </span>
                  <span className="text-[12.5px] font-medium text-white/90 whitespace-nowrap">
                    Faturamento
                  </span>
                  <span className="ml-auto text-[11px] font-semibold bg-white/20 text-white px-2 py-0.5 rounded-full">
                    1 a 28 out
                  </span>
                </div>
                <div className="flex items-center gap-2.5 mt-2">
                  <b className="text-[44px] font-semibold tracking-[-0.03em] leading-none text-white">
                    {money(fat)}
                  </b>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/20 px-2 py-0.5 text-[11.5px] font-bold text-white">
                    <ArrowUpRightIcon className="size-3" />
                    8%
                  </span>
                </div>
                <span className="text-[12px] text-white/90 mt-0.5">
                  setembro no mesmo dia: {money(SET_VALS[27])}
                </span>
                <div className="grid grid-cols-2 gap-0 pt-3 mt-auto border-t border-white/20">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] text-white/85">Meta do mês</span>
                    <b className="text-[18px] font-semibold text-white leading-tight">
                      {pctMeta}%
                    </b>
                    <small className="text-[11px] text-white/85">de {money(META)}</small>
                  </div>
                  <div className="flex flex-col gap-0.5 pl-3.5 border-l border-white/20">
                    <span className="text-[11px] text-white/85">Previsão</span>
                    <b className="text-[18px] font-semibold text-white leading-tight">
                      {money(prev)}
                    </b>
                    <small className="text-[11px] text-white/85">{ppMeta}% da meta</small>
                  </div>
                </div>
                <div
                  className="relative h-2.5 rounded-full bg-white/25 mt-2.5 overflow-hidden"
                  role="img"
                  aria-label={`${pctMeta}% da meta realizado; previsão ${ppMeta}%`}
                >
                  <i
                    className="block h-full bg-white rounded-full transition-all"
                    style={{ width: `${Math.min(100, pctMeta)}%` }}
                  />
                  <s
                    className="absolute top-0 h-full rounded-r-full bg-white/50"
                    style={{
                      left: `${Math.min(100, pctMeta)}%`,
                      width: `${Math.max(0, Math.min(100, ppMeta) - Math.min(100, pctMeta))}%`,
                    }}
                  />
                </div>
              </div>

              {/* 4 KPIs de apoio */}
              <StatTile
                icone={<ReceiptTextIcon className="size-4" />}
                label="Ticket médio"
                valor={formatBRL(dados.indicadores.ticketMedio)}
                deltaTxt={dados.indicadores.variacaoPct.ticketMedio !== null ? `${dados.indicadores.variacaoPct.ticketMedio > 0 ? '+' : ''}${dados.indicadores.variacaoPct.ticketMedio}%` : '—'}
                good={(dados.indicadores.variacaoPct.ticketMedio ?? 0) >= 0}
                vals={[84, 86, 85, 88, 87, 89, 88, 90, 89, 91, 89, 93]}
              />
              <StatTile
                icone={<HomeIcon className="size-4" />}
                label="Lucro do salão"
                valor={money(11140)}
                deltaTxt="3%"
                good={true}
                vals={[8.2, 9.1, 7.4, 8.0, 9.6, 9.0, 9.8, 9.4, 10.2, 10.0, 10.8, 11.1]}
              />
              <StatTile
                icone={<CalendarIcon className="size-4" />}
                label="Agenda ocupada"
                valor="71%"
                deltaTxt="2 pts"
                good={false}
                vals={[66, 70, 62, 64, 69, 68, 72, 70, 73, 72, 73, 71]}
              />
              <StatTile
                icone={<RefreshCwIcon className="size-4" />}
                label="Voltam no ritmo"
                valor="64%"
                deltaTxt="6 pts"
                good={true}
                vals={[52, 55, 53, 56, 57, 56, 58, 59, 60, 58, 58, 64]}
              />
            </div>

            {modoTabela ? (
              <Tile className="p-0 overflow-hidden">
                <table className="w-full text-[13.5px]">
                  <thead>
                    <tr className="border-b border-ink/8 text-left text-[11px] font-semibold text-ink-3 uppercase tracking-wider">
                      <th className="px-4 py-3">Dia de outubro</th>
                      <th className="px-4 py-3 text-right">Acumulado</th>
                      <th className="px-4 py-3 text-right">Setembro no mesmo dia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {OUT.map((v, i) =>
                      i % 3 === 2 || i === 27 ? (
                        <tr key={i} className="border-t border-ink/6">
                          <td className="px-4 py-2.5 font-medium">{i + 1}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{money(v)}</td>
                          <td className="px-4 py-2.5 text-right text-ink-2">
                            {money(SET_VALS[i])}
                          </td>
                        </tr>
                      ) : null,
                    )}
                    <tr className="border-t border-ink/8 bg-tile-2/40">
                      <td className="px-4 py-2.5 font-medium">31 (previsão)</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-purple-d">
                        {money(FC[3])}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-2">{money(SET_VALS[29])}</td>
                    </tr>
                  </tbody>
                </table>
              </Tile>
            ) : (
              <>
                {/* 1. FATURAMENTO */}
                <SecaoSeparador titulo="Faturamento" />
                <div className="grid grid-cols-[1.75fr_1fr] gap-3">
                  {/* Gráfico de Acumulado */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<LineChartIcon className="size-4" />}
                      titulo={
                        periodo === 'mes' ? 'Faturamento acumulado' : 'Faturamento por mês'
                      }
                      subtitulo={periodo === 'mes' ? 'por data do atendimento' : 'outubro até o dia 28'}
                      direita={
                        periodo === 'mes' ? (
                          <div className="flex items-center gap-3 text-[12px] text-ink-2">
                            <span className="inline-flex items-center gap-1.5">
                              <i className="size-2 rounded-[2px]" style={{ background: C1 }} />
                              Outubro
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <i className="size-2 rounded-[2px]" style={{ background: MUTED }} />
                              Setembro
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <i className="size-2 rounded-[2px]" style={{ background: C2 }} />
                              Meta
                            </span>
                          </div>
                        ) : null
                      }
                    />
                    {periodo === 'mes' ? (
                      <svg
                        className="w-full h-auto block overflow-visible select-none"
                        viewBox={`0 0 ${W} ${H}`}
                        role="img"
                        aria-label={`Faturamento acumulado: ${money(outValorHoje)} até o dia 28`}
                      >
                        <defs>
                          <linearGradient id="ga4" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0" stopColor={C1} stopOpacity=".22" />
                            <stop offset="1" stopColor={C1} stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        {[0, 15000, 30000, 45000].map((v) => (
                          <g key={v}>
                            <line
                              x1={L}
                              x2={W - R}
                              y1={yCoord(v)}
                              y2={yCoord(v)}
                              stroke={GRID}
                              strokeWidth="1"
                            />
                            <text
                              x={L - 10}
                              y={yCoord(v) + 4}
                              textAnchor="end"
                              className="text-[10.5px] fill-ink-3 tabular-nums"
                            >
                              {v ? `${v / 1000} mil` : '0'}
                            </text>
                          </g>
                        ))}
                        {[1, 8, 15, 22, 29].map((d) => (
                          <text
                            key={d}
                            x={xCoord(d)}
                            y={H - 6}
                            textAnchor="middle"
                            className="text-[10.5px] fill-ink-3"
                          >
                            {d} out
                          </text>
                        ))}
                        <rect
                          x={xCoord(28)}
                          y={T}
                          width={xCoord(31) - xCoord(28)}
                          height={H - T - B}
                          fill={C1}
                          opacity=".04"
                          rx="6"
                        />
                        <line
                          x1={L}
                          x2={W - R}
                          y1={yCoord(META)}
                          y2={yCoord(META)}
                          stroke={C2}
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                        <PillBadge
                          x={W - R}
                          y={yCoord(META) - 14}
                          txt={`meta ${money(META)}`}
                          anchor="end"
                          dark={false}
                        />
                        <path
                          d={smooth(setPts)}
                          fill="none"
                          stroke={MUTED}
                          strokeWidth="2"
                          strokeLinecap="round"
                          opacity=".7"
                        />
                        <path
                          d={`${smooth(outPts)} L${xCoord(28)},${yCoord(0)} L${xCoord(1)},${yCoord(0)} Z`}
                          fill="url(#ga4)"
                        />
                        <path
                          d={smooth(outPts)}
                          fill="none"
                          stroke={C1}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <path
                          d={smooth(fcPts)}
                          fill="none"
                          stroke={C1}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          opacity=".3"
                        />
                        <circle
                          cx={xCoord(31)}
                          cy={yCoord(FC[3])}
                          r="5"
                          fill="#fff"
                          stroke={C1}
                          strokeWidth="2"
                          opacity=".8"
                        />
                        <circle
                          cx={xCoord(28)}
                          cy={yCoord(outValorHoje)}
                          r="9"
                          fill={C1}
                          opacity=".15"
                        />
                        <circle
                          cx={xCoord(28)}
                          cy={yCoord(outValorHoje)}
                          r="5"
                          fill={C1}
                          stroke="#fff"
                          strokeWidth="2"
                        />
                        <PillBadge
                          x={xCoord(28) - 14}
                          y={yCoord(outValorHoje) + 26}
                          txt={`hoje ${money(outValorHoje)}`}
                        />
                        <text
                          x={(xCoord(28) + xCoord(31)) / 2}
                          y={H - B - 8}
                          textAnchor="middle"
                          className="text-[10.5px] fill-ink-3"
                        >
                          previsão
                        </text>
                      </svg>
                    ) : (
                      <svg
                        className="w-full h-auto block select-none"
                        viewBox={`0 0 ${W} ${H}`}
                        role="img"
                        aria-label="Faturamento dos últimos 12 meses"
                      >
                        {[0, 10000, 20000, 30000, 40000].map((v) => (
                          <g key={v}>
                            <line
                              x1={L}
                              x2={W - 16}
                              y1={T + (1 - v / 40000) * (H - T - B)}
                              y2={T + (1 - v / 40000) * (H - T - B)}
                              stroke={GRID}
                            />
                            <text
                              x={L - 10}
                              y={T + (1 - v / 40000) * (H - T - B) + 4}
                              textAnchor="end"
                              className="text-[10.5px] fill-ink-3 tabular-nums"
                            >
                              {v ? `${v / 1000} mil` : '0'}
                            </text>
                          </g>
                        ))}
                        {MONTHS.map(([m, v], i) => {
                          const gap = (W - L - 16) / 12
                          const bw = 24
                          const h = (v / 40000) * (H - T - B)
                          const cx = L + gap * i + gap / 2
                          const last = i === 11
                          return (
                            <g key={m}>
                              <path
                                d={`M${cx - bw / 2},${H - B} v${-(h - 6)} q0,-6 6,-6 h${bw - 12} q6,0 6,6 v${h - 6} z`}
                                fill={last ? C1 : C1L}
                              />
                              <text
                                x={cx}
                                y={H - 8}
                                textAnchor="middle"
                                className={cn(
                                  'text-[10.5px]',
                                  last ? 'fill-ink font-semibold' : 'fill-ink-3',
                                )}
                              >
                                {m}
                              </text>
                              {last ? (
                                <PillBadge x={cx} y={H - B - h - 18} txt={k(v)} anchor="middle" />
                              ) : null}
                            </g>
                          )
                        })}
                      </svg>
                    )}
                  </Tile>

                  {/* Previsão do Mês */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col justify-between">
                    <CardCabecalho
                      icone={<SparklesIcon className="size-4" />}
                      titulo="Previsão do mês"
                      subtitulo="agenda marcada + média dos encaixes"
                    />
                    <div className="flex flex-col gap-0.5">
                      <b className="text-[34px] font-semibold tracking-[-0.025em] text-ink leading-tight">
                        {money(prev)}
                      </b>
                      <span className="text-[12px] text-ink-3">
                        deve fechar outubro · {ppMeta >= 100 ? 'acima da meta' : `a ${money(META - prev)} da meta`}
                      </span>
                    </div>

                    <div
                      className="relative h-3 rounded-md bg-purple-100 mt-4 overflow-visible"
                      role="img"
                      aria-label={`${pctMeta}% realizado, previsão ${ppMeta}%`}
                    >
                      <i
                        className="block h-full bg-purple-d rounded-md transition-all"
                        style={{ width: `${Math.min(100, pctMeta)}%` }}
                      />
                      <b
                        className="absolute top-0 h-full rounded-r-md"
                        style={{
                          left: `${Math.min(100, pctMeta)}%`,
                          width: `${Math.max(0, Math.min(100, ppMeta) - Math.min(100, pctMeta))}%`,
                          background:
                            'repeating-linear-gradient(135deg, rgba(122,98,199,.35) 0 3px, rgba(122,98,199,.15) 3px 6px)',
                        }}
                      />
                      <em
                        className="absolute top-[-4px] w-[3px] h-5 rounded-[2px] bg-ink -translate-x-1/2"
                        style={{ left: `${Math.min(99.5, ppMeta)}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-[11.5px] text-ink-3 mt-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[3px] bg-purple-d" />
                        realizado {pctMeta}%
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[3px] bg-purple-d/35" />
                        previsão {ppMeta}%
                      </span>
                      <span>meta {k(META)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 my-4">
                      <div className="flex flex-col gap-0.5 p-2.5 rounded-[14px] bg-tile-2">
                        <span className="text-[11.5px] text-ink-3">Horários livres até sábado</span>
                        <b className="text-[15px] font-semibold text-ink">11</b>
                      </div>
                      <div className="flex flex-col gap-0.5 p-2.5 rounded-[14px] bg-tile-2">
                        <span className="text-[11.5px] text-ink-3">Despesas fixas</span>
                        <b className="text-[15px] font-semibold text-ink">cobertas desde 9 out</b>
                      </div>
                    </div>

                    {ppMeta < 100 ? (
                      <button
                        type="button"
                        onClick={() =>
                          toast('Abriria o compartilhar com os horários livres até sábado')
                        }
                        className={cn(
                          'w-full inline-flex h-10 items-center justify-center gap-2 rounded-full bg-action text-white text-[13.5px] font-semibold transition-colors hover:bg-action-h',
                          focusRing,
                        )}
                      >
                        <Share2Icon className="size-4" />
                        Divulgar horários livres
                      </button>
                    ) : null}
                  </Tile>
                </div>

                {/* 2. SERVIÇOS E EQUIPE */}
                <SecaoSeparador titulo="Serviços e equipe" />
                <div className="grid grid-cols-[1fr_1.35fr] gap-3 items-start">
                  {/* Serviços */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<ScissorsIcon className="size-4" />}
                      titulo="Serviços"
                      subtitulo={
                        servicosModo === 'rec' ? 'receita no mês' : 'o que fica com o salão no mês'
                      }
                      direita={
                        <Segmented
                          options={[
                            { id: 'rec', label: 'Receita' },
                            { id: 'luc', label: 'Lucro do salão' },
                          ]}
                          value={servicosModo}
                          onChange={setServicosModo}
                          label="Métrica de serviços"
                        />
                      }
                    />
                    <div className="flex flex-col gap-2.5">
                      {servicosLista.map((s, i) => {
                        const val = servicosModo === 'rec' ? s[1] : s[2]
                        const perc = Math.max(2, (val / maxSvc) * 100)
                        const margem = Math.round((s[2] / s[1]) * 100)
                        return (
                          <div key={s[0]} className="flex items-start gap-2.5">
                            <span
                              className={cn(
                                'size-5 rounded-[7px] text-[11px] font-bold grid place-items-center flex-none mt-0.5',
                                i === 0 ? 'bg-purple-50 text-purple-d' : 'bg-tile-2 text-ink-3',
                              )}
                            >
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0 flex flex-col gap-1">
                              <div className="flex justify-between items-center text-[13px]">
                                <span className="font-medium text-ink truncate">{s[0]}</span>
                                <b className="font-semibold text-ink tabular-nums">{money(val)}</b>
                              </div>
                              <i className="block h-2 rounded-[6px] bg-[#F1EEFA] overflow-hidden">
                                <em
                                  className={cn(
                                    'block h-full rounded-[6px] transition-all',
                                    i === 0 ? 'bg-[#7A62C7]' : 'bg-[#9C88DD]',
                                  )}
                                  style={{ width: `${perc}%` }}
                                />
                              </i>
                              <small className="text-[11px] text-ink-3">
                                {servicosModo === 'rec'
                                  ? `${margem}% fica com o salão`
                                  : `de ${money(s[1])} em receita`}
                              </small>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    {/* Nota Adicionais */}
                    <div className="flex items-center gap-2.5 mt-3.5 p-3 rounded-[16px] bg-purple-50">
                      <span className="size-7 rounded-[9px] bg-white text-purple-d grid place-items-center flex-none">
                        <PlusIcon className="size-3.5" />
                      </span>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <b className="text-[13px] font-semibold text-ink truncate">
                          Adicionais em 29% dos atendimentos
                        </b>
                        <span className="text-[11.5px] text-ink-2">{money(2860)} no mês</span>
                      </div>
                      <Delta txt="18%" good={true} />
                    </div>
                  </Tile>

                  {/* Profissionais */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<UsersIcon className="size-4" />}
                      titulo="Profissionais"
                      subtitulo="outubro até agora"
                    />
                    <div className="grid grid-cols-3 gap-2.5">
                      {profissionaisLista.map((p) => (
                        <div
                          key={p.nome}
                          className="flex flex-col gap-3 p-3.5 rounded-[18px] bg-[#FAF9F7] ring-1 ring-inset ring-ink/7 min-w-0"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar nome={p.nome} tamanho={40} />
                            <div className="flex-1 min-w-0 flex flex-col">
                              <b className="text-[14px] font-semibold text-ink truncate">
                                {p.nome}
                              </b>
                              <span className="text-[11px] text-ink-3 truncate">{p.papel}</span>
                            </div>
                            {p.delta ? <Delta txt={p.delta} good={p.good} /> : null}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="flex flex-col">
                              <span className="text-[11px] text-ink-3">Faturou</span>
                              <b className="text-[16px] font-semibold text-ink tracking-[-0.01em]">
                                {money(p.faturamento)}
                              </b>
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[11px] text-ink-3">Ticket</span>
                              <b className="text-[16px] font-semibold text-ink tracking-[-0.01em]">
                                {formatBRL(p.ticket).replace(',00', '')}
                              </b>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            <RingGauge pct={p.ocupacao} label="agenda ocupada" />
                            <RingGauge pct={p.retorno} label="clientes voltam" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </Tile>
                </div>

                {/* 3. CLIENTES */}
                <SecaoSeparador titulo="Clientes" />
                <div className="grid grid-cols-[1.1fr_1fr_1fr] gap-3">
                  {/* Clientes atendidas */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<UsersIcon className="size-4" />}
                      titulo="Clientes atendidas"
                      subtitulo="por mês, últimos 6 meses"
                    />
                    <div className="flex items-center gap-3 text-[12px] text-ink-2 -mt-1.5 mb-2">
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[2px]" style={{ background: C1 }} />
                        Recorrentes
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[2px]" style={{ background: C2 }} />
                        Novas
                      </span>
                    </div>
                    {/* SVG Stacked Bar Chart */}
                    <svg
                      className="w-full h-auto block select-none"
                      viewBox="0 0 340 190"
                      role="img"
                      aria-label="Clientes atendidas por mês, recorrentes e novas"
                    >
                      {[0, 100, 200, 300].map((v) => (
                        <line
                          key={v}
                          x1="0"
                          x2="340"
                          y1={26 + (1 - v / 340) * (190 - 26 - 24)}
                          y2={26 + (1 - v / 340) * (190 - 26 - 24)}
                          stroke={GRID}
                        />
                      ))}
                      {CLI_MONTHS.map(([m, r, n], i) => {
                        const gap = 340 / 6
                        const bw = 26
                        const cx = gap * i + gap / 2
                        const hr = (r / 340) * (190 - 26 - 24)
                        const hn = (n / 340) * (190 - 26 - 24)
                        const y0 = 190 - 24
                        const last = i === 5
                        return (
                          <g key={m}>
                            <rect
                              x={cx - bw / 2}
                              y={y0 - hr}
                              width={bw}
                              height={hr}
                              fill={C1}
                              opacity={last ? 1 : 0.75}
                            />
                            <path
                              d={`M${cx - bw / 2},${y0 - hr - 2} v${-(hn - 6)} q0,-6 6,-6 h${bw - 12} q6,0 6,6 v${hn - 6} z`}
                              fill={C2}
                              opacity={last ? 1 : 0.75}
                            />
                            <text
                              x={cx}
                              y={190 - 6}
                              textAnchor="middle"
                              className={cn(
                                'text-[10.5px]',
                                last ? 'fill-ink font-semibold' : 'fill-ink-3',
                              )}
                            >
                              {m}
                            </text>
                            {last ? (
                              <PillBadge
                                x={cx}
                                y={y0 - hr - hn - 18}
                                txt={String(r + n)}
                                anchor="middle"
                              />
                            ) : null}
                          </g>
                        )
                      })}
                    </svg>
                  </Tile>

                  {/* De onde vêm as novas */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<SparklesIcon className="size-4" />}
                      titulo="De onde vêm as novas"
                      subtitulo="61 clientes novas em outubro"
                    />
                    <div className="flex flex-col gap-2.5">
                      {ORIGENS.map((o, i) => (
                        <div key={o[0]} className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'size-5 rounded-[7px] text-[11px] font-bold grid place-items-center flex-none',
                              i === 0 ? 'bg-purple-50 text-purple-d' : 'bg-tile-2 text-ink-3',
                            )}
                          >
                            {i + 1}
                          </span>
                          <div className="flex-1 min-w-0 flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[13px]">
                              <span className="font-medium text-ink truncate">{o[0]}</span>
                              <b className="font-semibold text-ink tabular-nums">{o[1]}</b>
                            </div>
                            <i className="block h-2 rounded-[6px] bg-[#F1EEFA] overflow-hidden">
                              <em
                                className="block h-full rounded-[6px] bg-[#7A62C7]"
                                style={{ width: `${(o[1] / maxOrig) * 100}%` }}
                              />
                            </i>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Tile>

                  {/* Perdas no mês */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col justify-between">
                    <div>
                      <CardCabecalho
                        icone={<UserXIcon className="size-4 text-red" />}
                        titulo="Perdas no mês"
                        subtitulo="faltas e cancelamentos de última hora"
                      />
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <div className="flex flex-col gap-1 p-3 rounded-[14px] bg-[#FAF9F7] ring-1 ring-inset ring-ink/7">
                          <span className="size-7 rounded-[9px] bg-red-50 text-red grid place-items-center mb-1">
                            <UserXIcon className="size-4" />
                          </span>
                          <b className="text-[20px] font-semibold text-ink leading-tight">
                            {money(1240)}
                          </b>
                          <span className="text-[12px] text-ink-3">13 faltas</span>
                        </div>
                        <div className="flex flex-col gap-1 p-3 rounded-[14px] bg-[#FAF9F7] ring-1 ring-inset ring-ink/7">
                          <span className="size-7 rounded-[9px] bg-red-50 text-red grid place-items-center mb-1">
                            <BanIcon className="size-4" />
                          </span>
                          <b className="text-[20px] font-semibold text-ink leading-tight">
                            {money(610)}
                          </b>
                          <span className="text-[12px] text-ink-3">6 cancelamentos</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mt-3.5 p-2.5 rounded-[16px] bg-purple-50">
                      <span className="size-7 rounded-[9px] bg-white text-purple-d grid place-items-center flex-none">
                        <SparklesIcon className="size-3.5" />
                      </span>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <b className="text-[12.5px] font-semibold text-ink leading-tight whitespace-nowrap">
                          3 clientes concentram 6 faltas
                        </b>
                        <span className="text-[11px] text-ink-2 leading-tight whitespace-nowrap">
                          pedir confirmação na véspera
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavegar?.('clientes')}
                        className={cn(
                          'inline-flex h-7 items-center px-2.5 rounded-full bg-white text-[12px] font-semibold text-ink shadow-sm shrink-0',
                          focusRing,
                        )}
                      >
                        Ver
                      </button>
                    </div>
                  </Tile>
                </div>

                {/* 4. AGENDA E CUSTOS */}
                <SecaoSeparador titulo="Agenda e custos" />
                <div className="grid grid-cols-[1.4fr_1fr] gap-3">
                  {/* Heatmap Ocupação */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<CalendarIcon className="size-4" />}
                      titulo="Ocupação por dia e hora"
                      subtitulo="média das últimas 4 semanas"
                    />
                    <div
                      className="grid grid-cols-[36px_repeat(10,1fr)] gap-1 select-none"
                      role="img"
                      aria-label="Ocupação média por dia e hora"
                    >
                      <span />
                      {HRS.map((h) => (
                        <span
                          key={h}
                          className="text-[10.5px] text-ink-3 text-center flex items-center justify-center font-medium"
                        >
                          {h}h
                        </span>
                      ))}
                      {WDS.map((d, di) => (
                        <React.Fragment key={d}>
                          <span className="text-[10.5px] text-ink-3 flex items-center font-medium">
                            {d}
                          </span>
                          {HRS.map((h) => {
                            const fechado = d === 'Sáb' && h > 14
                            const val = fechado ? null : occCalc(di, h)
                            const destaqueBaixo = di < 2 && h >= 14 && h <= 16
                            const rampIdx =
                              val == null ? 0 : Math.min(6, Math.floor(val / 15))
                            return (
                              <i
                                key={h}
                                className={cn(
                                  'h-[30px] rounded-[8px] transition-transform hover:scale-105',
                                  fechado &&
                                    'bg-[repeating-linear-gradient(135deg,rgba(120,120,128,.08)_0_4px,transparent_4px_8px)]',
                                  destaqueBaixo && 'ring-2 ring-inset ring-coral',
                                )}
                                style={{
                                  background: fechado ? undefined : RAMP[rampIdx],
                                }}
                                title={
                                  fechado
                                    ? `${d} ${h}h: salão fechado`
                                    : `${d} ${h}h: ${val}% ocupado`
                                }
                              />
                            )
                          })}
                        </React.Fragment>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-1 text-[11px] text-ink-3 mt-2.5">
                      <span className="mr-1">menos ocupado</span>
                      {RAMP.map((c) => (
                        <i key={c} className="w-[18px] h-2 rounded-[3px]" style={{ background: c }} />
                      ))}
                      <span className="ml-1">mais ocupado</span>
                    </div>

                    <div className="flex items-center gap-2.5 mt-3.5 p-3 rounded-[16px] bg-purple-50">
                      <span className="size-7 rounded-[9px] bg-white text-purple-d grid place-items-center flex-none">
                        <SparklesIcon className="size-3.5" />
                      </span>
                      <div className="flex-1 min-w-0 flex flex-col">
                        <b className="text-[13px] font-semibold text-ink truncate">
                          Terça e quarta, 14h–16h: 38% ocupado
                        </b>
                        <span className="text-[11.5px] text-ink-2 truncate">
                          uma campanha para esses horários pode encher a agenda
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          toast('Criaria campanha focada em preencher terças e quartas à tarde')
                        }
                        className={cn(
                          'inline-flex h-8 items-center px-3 rounded-full bg-action text-[12.5px] font-semibold text-white shadow-lift hover:bg-action-h',
                          focusRing,
                        )}
                      >
                        Criar campanha
                      </button>
                    </div>
                  </Tile>

                  {/* Despesas do mês */}
                  <Tile className="bg-tile/95 rounded-[24px] p-[18px] shadow-lift ring-1 ring-inset ring-ink/7 flex flex-col">
                    <CardCabecalho
                      icone={<CoinsIcon className="size-4" />}
                      titulo="Despesas do mês"
                      subtitulo={`${money(totDesp)} · ${Math.round((totDesp / fat) * 100)}% do faturamento`}
                      direita={
                        <button
                          type="button"
                          onClick={() => onNavegar?.('despesas')}
                          className={cn(
                            'inline-flex h-8 items-center px-3 rounded-full bg-tile-2 text-[12.5px] font-semibold text-ink hover:bg-ink/5',
                            focusRing,
                          )}
                        >
                          Gerenciar
                        </button>
                      }
                    />

                    {/* Split bar */}
                    <div
                      className="flex gap-0.5 h-3 rounded-[6px] overflow-hidden"
                      role="img"
                      aria-label={`Despesas fixas ${money(fixDesp)}, variáveis ${money(varDesp)}`}
                    >
                      <i className="h-full" style={{ flex: fixDesp, background: C1 }} />
                      <i className="h-full" style={{ flex: varDesp, background: C1L }} />
                    </div>

                    <div className="flex items-center gap-3 text-[12px] text-ink-2 my-2">
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[2px]" style={{ background: C1 }} />
                        Fixas {money(fixDesp)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="size-2 rounded-[2px]" style={{ background: C1L }} />
                        Variáveis {money(varDesp)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {DESPESAS.map((d, i) => {
                        const perc = Math.max(2, (d[1] / maxDesp) * 100)
                        const pctTot = Math.round((d[1] / totDesp) * 100)
                        return (
                          <div key={d[0]} className="flex items-start gap-2.5">
                            <span
                              className={cn(
                                'size-5 rounded-[7px] text-[11px] font-bold grid place-items-center flex-none mt-0.5',
                                i === 0 ? 'bg-purple-50 text-purple-d' : 'bg-tile-2 text-ink-3',
                              )}
                            >
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0 flex flex-col gap-1">
                              <div className="flex justify-between items-center text-[13px]">
                                <span className="font-medium text-ink truncate">{d[0]}</span>
                                <b className="font-semibold text-ink tabular-nums">{money(d[1])}</b>
                              </div>
                              <i className="block h-2 rounded-[6px] bg-[#F1EEFA] overflow-hidden">
                                <em
                                  className={cn(
                                    'block h-full rounded-[6px] transition-all',
                                    i === 0 ? 'bg-[#7A62C7]' : 'bg-[#9C88DD]',
                                  )}
                                  style={{ width: `${perc}%` }}
                                />
                              </i>
                              <small className="text-[11px] text-ink-3">
                                {d[2]} · {pctTot}%
                              </small>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </Tile>
                </div>
              </>
            )}
          </div>
        )
      }}
    </ReadStateView>
  )
}
