import * as React from 'react'

import { cn } from '@/lib/utils'

export type MoneyState = 'normal' | 'stale' | 'unsure' | 'error'

export interface MoneyProps {
  /** Valor em reais (o HTTP financeiro devolve reais). `null`/`undefined` = indisponível: nunca vira R$ 0,00. */
  value: number | null | undefined
  /** `stale` = dado antigo; `unsure` = sem confirmação (sublinhado tracejado); `error` = falha de leitura. */
  state?: MoneyState
  /** `integer` omite centavos visuais quando zeros ou arredondados (cards estreitos de KPI). */
  precision?: 'cents' | 'integer'
  /** Classe de tamanho, ex.: `text-hero`. O tamanho dos centavos e do R$ é relativo (em). */
  className?: string
}

const NUMBER = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Divide o valor em sinal, parte inteira e centavos, no formato BRL. */
export function splitMoney(value: number): { negative: boolean; integer: string; cents: string } {
  const parts = NUMBER.formatToParts(Math.abs(value))
  const integer = parts
    .filter((p) => p.type === 'integer' || p.type === 'group')
    .map((p) => p.value)
    .join('')
  const cents = parts.find((p) => p.type === 'fraction')?.value ?? '00'
  return { negative: value < 0 && Math.abs(value) >= 0.005, integer, cents }
}

/** Texto completo para leitores de tela e testes: `R$ 1.250,00`. */
export function formatBRL(value: number): string {
  const { negative, integer, cents } = splitMoney(value)
  return `${negative ? '−' : ''}R$ ${integer},${cents}`
}

export function Money({ value, state = 'normal', precision = 'cents', className }: MoneyProps) {
  const unavailable = value == null || !Number.isFinite(value) || state === 'error'
  const numeric = unavailable ? null : precision === 'integer' ? Math.round(value as number) : (value as number)
  const shown = numeric === null ? null : splitMoney(numeric)
  const label = shown
    ? precision === 'integer'
      ? `${shown.negative ? '−' : ''}R$ ${shown.integer}`
      : formatBRL(numeric as number)
    : 'Valor indisponível'

  return (
    <span
      data-slot="v3-money"
      data-state={unavailable ? 'error' : state}
      className={cn(
        'whitespace-nowrap font-light tracking-[-0.04em] tabular-nums',
        unavailable && 'opacity-50',
        state === 'stale' && !unavailable && 'opacity-80',
        state === 'unsure' &&
          !unavailable &&
          'underline decoration-amber/70 decoration-[1.5px] decoration-dashed underline-offset-[.18em]',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">
        {shown?.negative ? '−' : ''}
        <span className="mr-[.22em] align-[.62em] text-[.42em] font-normal tracking-normal opacity-70">R$</span>
        {shown ? shown.integer : '—'}
        {precision === 'cents' ? (
          <span data-money-cents className="text-[.5em] tracking-[-0.01em] opacity-55">
            ,{shown ? shown.cents : '—'}
          </span>
        ) : null}
      </span>
    </span>
  )
}
