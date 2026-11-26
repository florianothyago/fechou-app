import * as React from 'react'
import { ArrowUpRightIcon, ClockIcon, SparklesIcon, UsersIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'
import { formatBRL } from './money'

export type SuggestionTone = 'lavender' | 'coral'

export interface SuggestionCardProps {
  tone?: SuggestionTone
  tag: string
  title: string
  description: string
  potentialValue?: number | null
  footerLabel: string
  href?: string
  onAction?: () => void
  className?: string
}

/** Cartão translúcido de oportunidade/sugestão (.sug) nas variantes lavender e coral. */
export function SuggestionCard({
  tone = 'lavender',
  tag,
  title,
  description,
  potentialValue,
  footerLabel,
  href,
  onAction,
  className,
}: SuggestionCardProps) {
  const isCoral = tone === 'coral'

  const content = (
    <div className="flex h-full flex-col justify-between gap-3">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-micro font-semibold',
              isCoral ? 'bg-coral-50 text-coral-ink' : 'bg-purple-50 text-purple-ink',
            )}
          >
            {isCoral ? (
              <UsersIcon className="size-3" aria-hidden="true" />
            ) : (
              <ClockIcon className="size-3" aria-hidden="true" />
            )}
            {tag}
          </span>
          {potentialValue !== undefined && potentialValue !== null && potentialValue > 0 ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-micro font-semibold tabular-nums',
                isCoral ? 'bg-tile/80 text-coral-ink' : 'bg-tile/80 text-purple-ink',
              )}
            >
              <SparklesIcon className="size-3" aria-hidden="true" />
              Potencial {formatBRL(potentialValue)}
            </span>
          ) : null}
        </div>
        <h3 className="mt-2.5 text-title-sm font-semibold leading-snug text-ink">{title}</h3>
        <p className="mt-1 text-body-sm leading-relaxed text-ink-2">{description}</p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-hair pt-2.5">
        <span className={cn('text-label font-semibold', isCoral ? 'text-coral-ink' : 'text-purple-ink')}>
          {footerLabel}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'grid size-8 place-items-center rounded-full bg-tile/90 shadow-soft',
            isCoral ? 'text-coral-ink' : 'text-purple-ink',
          )}
        >
          <ArrowUpRightIcon className="size-4" />
        </span>
      </div>
    </div>
  )

  const baseClass = cn(
    'block w-full rounded-tile p-4 text-left ring-1 ring-inset transition-transform active:scale-[0.99]',
    isCoral
      ? 'bg-coral-50/80 ring-coral/25'
      : 'bg-purple-50/80 ring-purple-100',
    focusRing,
    className,
  )

  if (href) {
    return (
      <a href={href} className={baseClass}>
        {content}
      </a>
    )
  }

  return (
    <button type="button" onClick={onAction} className={baseClass}>
      {content}
    </button>
  )
}
