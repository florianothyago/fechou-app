'use client'

import * as React from 'react'
import { MotionConfig, motion } from 'framer-motion'

import { cn } from '@/lib/utils'
import { focusRing, SHEET_EASE } from './focus'

export interface SegmentedOption<T extends string = string> {
  id: T
  label: React.ReactNode
  /** Contador ao lado do rótulo. */
  count?: number
}

export interface SegmentedProps<T extends string = string> {
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (id: T) => void
  /** Nome do grupo para leitores de tela. */
  label: string
  className?: string
}

/**
 * Controle segmentado com polegar animado (`layoutId`). `radiogroup` com tabulação única:
 * Tab entra na opção marcada; setas, Home e End movem e marcam a opção.
 */
export function Segmented<T extends string = string>({ options, value, onChange, label, className }: SegmentedProps<T>) {
  const thumbId = `seg-thumb-${React.useId()}`
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const selected = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  )

  function move(to: number) {
    const next = (to + options.length) % options.length
    onChange(options[next].id)
    refs.current[next]?.focus()
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const current = refs.current.findIndex((el) => el === document.activeElement)
    const from = current === -1 ? selected : current
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault()
        return move(from + 1)
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault()
        return move(from - 1)
      case 'Home':
        event.preventDefault()
        return move(0)
      case 'End':
        event.preventDefault()
        return move(options.length - 1)
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="radiogroup"
        aria-label={label}
        data-slot="v3-segmented"
        onKeyDown={onKeyDown}
        className={cn('relative flex rounded-full bg-ink/6 p-[3px]', className)}
      >
        {options.map((option, index) => {
          const active = index === selected
          return (
            <button
              key={option.id}
              ref={(el) => {
                refs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(option.id)}
              className={cn(
                'relative flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 text-[12px] font-medium transition-colors duration-200 ease-standard sm:gap-1.5 sm:px-3 sm:text-[13px] md:min-h-9',
                active ? 'font-semibold text-ink' : 'text-ink-2',
                focusRing,
              )}
            >
              {active ? (
                <motion.span
                  layoutId={thumbId}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-tile shadow-lift"
                  transition={{ duration: 0.38, ease: SHEET_EASE }}
                />
              ) : null}
              <span className="relative z-10 truncate">{option.label}</span>
              {option.count != null ? (
                <em
                  className={cn(
                    'relative z-10 grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-[5px] text-[11px] font-bold not-italic',
                    active ? 'bg-action text-white' : 'bg-ink/6 text-ink-2',
                  )}
                >
                  {option.count}
                </em>
              ) : null}
            </button>
          )
        })}
      </div>
    </MotionConfig>
  )
}
