import * as React from 'react'

import { compacto, escalaEixo, money, type Mes, type PontoDiario } from '../model/visao-geral'

const W = 680
const H = 260
const L = 48
const R = 16
const T = 20
const B = 28

function Eixo({ marcas, y }: { marcas: number[]; y: (v: number) => number }) {
  return (
    <g aria-hidden="true">
      {marcas.map(m => (
        <g key={m}>
          <line x1={L} x2={W - R} y1={y(m)} y2={y(m)} stroke="var(--chart-grid)" strokeWidth={m === 0 ? 1.5 : 1} />
          <text x={L - 8} y={y(m) + 4} textAnchor="end" fill="var(--chart-muted)" className="text-micro">
            {compacto(m)}
          </text>
        </g>
      ))}
    </g>
  )
}

/** Linha do acumulado do mês: realizado contínuo e previsto tracejado (C3, C4, C10). */
export function GraficoAcumulado({
  realizado,
  previsto,
  dias,
  meta,
}: {
  realizado: PontoDiario[]
  previsto: PontoDiario[]
  dias: number
  meta: number | null
}) {
  const valores = [...realizado, ...previsto].map(p => p.valor)
  const { min, max, marcas } = escalaEixo(Math.min(0, ...valores), Math.max(0, ...valores, meta ?? 0))
  const x = (d: number) => L + ((d - 1) / Math.max(1, dias - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B)
  const caminho = (pts: PontoDiario[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.dia).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')
  const ultimo = realizado[realizado.length - 1]
  const fim = previsto[previsto.length - 1]
  const descricao = [
    ultimo ? `Faturamento acumulado de ${money(ultimo.valor)} até o dia ${ultimo.dia}` : 'Sem faturamento realizado',
    fim && fim !== ultimo ? `previsão de ${money(fim.valor)} no dia ${fim.dia}` : null,
    meta !== null ? `meta de ${money(meta)}` : null,
  ].filter(Boolean).join('; ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={descricao}>
      <Eixo marcas={marcas} y={y} />
      {meta !== null && (
        <line x1={L} x2={W - R} y1={y(meta)} y2={y(meta)} stroke="var(--coral-d)" strokeDasharray="4 4" strokeWidth={1.5} />
      )}
      {previsto.length > 1 && (
        <path d={caminho(previsto)} fill="none" stroke="var(--purple)" strokeWidth={2.5} strokeDasharray="6 5" strokeLinecap="round" />
      )}
      {realizado.length > 0 && (
        <path d={caminho(realizado)} fill="none" stroke="var(--purple-d)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      )}
      {ultimo && <circle cx={x(ultimo.dia)} cy={y(ultimo.valor)} r={4.5} fill="var(--purple-d)" />}
      {[1, Math.ceil(dias / 2), dias].map(d => (
        <text key={d} x={x(d)} y={H - 8} textAnchor="middle" fill="var(--chart-muted)" className="text-micro" aria-hidden="true">
          {d}
        </text>
      ))}
    </svg>
  )
}

/** Barras por mês; negativo desce da linha zero; previsto em tom claro (C10, C11). */
export function GraficoMensal({ meses }: { meses: Mes[] }) {
  const valores = meses.map(m => m.valor ?? 0)
  const { min, max, marcas } = escalaEixo(Math.min(0, ...valores), Math.max(0, ...valores))
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B)
  const largura = (W - L - R) / Math.max(1, meses.length)
  const descricao = meses
    .filter(m => m.valor !== null)
    .map(m => `${m.mes} ${money(m.valor as number)}${m.previsto ? ' previsto' : ''}`)
    .join(', ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Faturamento por mês: ${descricao || 'sem dados'}`}>
      <Eixo marcas={marcas} y={y} />
      {meses.map((m, i) => {
        const cx = L + largura * i + largura / 2
        const v = m.valor
        return (
          <g key={m.mes}>
            {v !== null && (
              <rect
                x={cx - largura * 0.3}
                y={Math.min(y(v), y(0))}
                width={largura * 0.6}
                height={Math.max(1, Math.abs(y(v) - y(0)))}
                rx={4}
                fill={m.previsto ? 'var(--chart-seq-3)' : v < 0 ? 'var(--red)' : 'var(--purple-d)'}
              />
            )}
            <text x={cx} y={H - 8} textAnchor="middle" fill="var(--chart-muted)" className="text-micro" aria-hidden="true">
              {m.mes}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
