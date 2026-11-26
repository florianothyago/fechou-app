import * as React from 'react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'

export type PillTone = 'neutral' | 'info' | 'ok' | 'warn' | 'bad'

// Mapas completos: o Tailwind não detecta classes montadas por string.
const tones: Record<PillTone, string> = {
  neutral: 'bg-tile-2 text-ink-2',
  info: 'bg-purple-50 text-purple-ink',
  ok: 'bg-green-50 text-green-ink',
  warn: 'bg-amber-50 text-amber-ink',
  bad: 'bg-red-50 text-red-ink',
}

interface PillBase {
  icon?: React.ReactNode
  /** Contador à direita (ex.: pendências). */
  count?: number
}

export interface PillProps extends PillBase, Omit<React.ComponentProps<'button'>, 'children'> {
  children: React.ReactNode
  /** Filtro ligado: fundo tinta, texto branco. Sempre vira `aria-pressed`. */
  pressed?: boolean
}

/** Pílula de filtro (botão com estado ligado/desligado). */
export function Pill({ icon, count, pressed = false, className, children, type = 'button', ...props }: PillProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      data-slot="v3-pill"
      className={cn(
        'inline-flex min-h-11 flex-none items-center gap-2 rounded-full px-4 text-body font-medium transition-[background-color,color,transform] duration-200 ease-standard active:scale-[.97] md:min-h-10',
        pressed ? 'bg-ink text-white' : 'bg-tile/50 text-ink-2 ring-1 ring-inset ring-ink/14 hover:bg-tile/80',
        focusRing,
        className,
      )}
      {...props}
    >
      {icon}
      {children}
      {count != null ? (
        <em
          className={cn(
            'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-caption font-bold not-italic',
            pressed ? 'bg-white/20 text-white' : 'bg-tile-2 text-ink-2',
          )}
        >
          {count}
        </em>
      ) : null}
    </button>
  )
}

export interface PillTagProps extends PillBase, Omit<React.ComponentProps<'span'>, 'children'> {
  children: React.ReactNode
  tone?: PillTone
}

/** Etiqueta de status (não interativa). O ícone sempre acompanha o texto: cor nunca é o único sinal. */
export function PillTag({ icon, count, tone = 'neutral', className, children, ...props }: PillTagProps) {
  return (
    <span
      data-slot="v3-pill-tag"
      data-tone={tone}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold [&_svg]:size-3',
        tones[tone],
        className,
      )}
      {...props}
    >
      {icon}
      {children}
      {count != null ? <span>{count}</span> : null}
    </span>
  )
}

export interface PillGroupProps extends React.ComponentProps<'div'> {
  /** Nome do grupo para leitores de tela (ex.: "Filtrar atendimentos"). */
  label: string
}

/** Linha rolável de pílulas, sem barra de rolagem visível. */
export function PillGroup({ label, className, ...props }: PillGroupProps) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="v3-pill-group"
      className={cn('flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}
      {...props}
    />
  )
}
