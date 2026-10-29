import * as React from 'react'

import { cn } from '@/lib/utils'

export interface SectionHeaderProps {
  title: React.ReactNode
  /** Texto pequeno ao lado do título (ex.: "mantidas"). */
  hint?: React.ReactNode
  /** Parágrafo de apoio abaixo do título. */
  description?: React.ReactNode
  /** Ação à direita (link ou botão). O chamador define o elemento. */
  action?: React.ReactNode
  /** Nível do título, para não quebrar a hierarquia da tela. */
  level?: 2 | 3
  className?: string
  id?: string
}

export function SectionHeader({ title, hint, description, action, level = 2, className, id }: SectionHeaderProps) {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <header data-slot="v3-section-header" className={cn('mx-0.5 mt-6 mb-3', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Heading id={id} className="flex flex-wrap items-baseline gap-x-2.5 text-[17px] font-medium tracking-[-0.015em] text-ink">
          {title}
          {hint ? <small className="text-xs font-normal text-ink-2">{hint}</small> : null}
        </Heading>
        {action ? (
          <div className="shrink-0 text-[12.5px] font-semibold text-purple-d [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11 md:[&_a]:min-h-0 md:[&_button]:min-h-0">
            {action}
          </div>
        ) : null}
      </div>
      {description ? <p className="mt-1 max-w-[760px] text-[13px] text-ink-2">{description}</p> : null}
    </header>
  )
}
