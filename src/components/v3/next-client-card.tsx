import * as React from 'react'
import { AlertTriangleIcon, ClockIcon, QuoteIcon, ScissorsIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { ActionButton, WhatsAppCircleButton } from './action-button'
import { Avatar } from './avatar'
import { formatBRL } from './money'
import { Tile } from './tile'

export type NextClientState = 'normal' | 'late' | 'in_service'

export interface NextClientItem {
  label: string
  value?: number
}

export interface NextClientCardProps {
  state: NextClientState
  timeBadge: string
  headerLabel?: string
  clientName: string
  scheduleLabel: string
  items: NextClientItem[]
  note?: string | null
  careAlert?: string | null
  historyNote?: string | null
  progressPct?: number
  startLabel?: string
  endLabel?: string
  impactNotice?: string | null
  whatsappHref?: string
  onWhatsApp?: () => void
  primaryActionLabel: string
  onPrimaryAction?: () => void
  primaryDisabled?: boolean
  primaryBusy?: boolean
  secondaryActionLabel?: string
  onSecondaryAction?: () => void
  secondaryDisabled?: boolean
  errorMessage?: string | null
  className?: string
}

/** Bloco "Próxima cliente" / "Em atendimento" nos 3 momentos do `kit-01`. */
export function NextClientCard({
  state,
  timeBadge,
  headerLabel,
  clientName,
  scheduleLabel,
  items,
  note,
  careAlert,
  historyNote,
  progressPct = 0,
  startLabel,
  endLabel,
  impactNotice,
  whatsappHref,
  onWhatsApp,
  primaryActionLabel,
  onPrimaryAction,
  primaryDisabled,
  primaryBusy,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryDisabled,
  errorMessage,
  className,
}: NextClientCardProps) {
  const isInService = state === 'in_service'
  const isLate = state === 'late'
  const resolvedTitle = headerLabel ?? (isInService ? 'Em atendimento' : 'A seguir')
  const safeProgress = Math.max(3, Math.min(100, Number.isFinite(progressPct) ? Math.round(progressPct) : 0))

  return (
    <Tile as="section" aria-label={resolvedTitle} variant="solid" className={cn('p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-ink">
          {isInService ? <ScissorsIcon className="size-4" aria-hidden="true" /> : <ClockIcon className="size-4" aria-hidden="true" />}
          {resolvedTitle}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-meta font-semibold',
            isInService
              ? 'bg-purple-50 text-purple-ink'
              : isLate
                ? 'bg-amber-50 text-amber-ink'
                : 'bg-red-50 text-red-ink',
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full',
              isInService ? 'bg-purple-d' : isLate ? 'bg-amber' : 'bg-red',
            )}
          />
          {timeBadge}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <Avatar nome={clientName} tamanho={48} />
        <div className="min-w-0">
          <b className="block truncate text-title-lg font-semibold tracking-[-0.01em] text-ink">{clientName}</b>
          <span className="block truncate text-label text-ink-2">{scheduleLabel}</span>
        </div>
      </div>

      {items.length > 0 ? (
        <ul className="mt-3 divide-y divide-hair border-t border-hair">
          {items.map((item, idx) => (
            <li key={`${item.label}-${idx}`} className="flex items-baseline justify-between gap-3 py-2 text-body text-ink">
              <span className="truncate">{item.label}</span>
              {item.value !== undefined ? (
                <span className="shrink-0 font-medium text-ink-2 tabular-nums">{formatBRL(item.value)}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {isInService ? (
        <div className="mt-3.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-tile-2">
            <div className="h-full rounded-full bg-purple-d" style={{ width: `${safeProgress}%` }} />
          </div>
          {startLabel || endLabel ? (
            <div className="mt-1.5 flex justify-between text-meta text-ink-3 tabular-nums">
              <span>{startLabel}</span>
              <span>{endLabel}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {note ? (
        <div className="mt-2.5 flex items-start gap-2 rounded-card bg-tile-2/80 p-2.5 text-label leading-snug text-ink-2">
          <QuoteIcon className="mt-0.5 size-3.5 shrink-0 text-purple-ink" aria-hidden="true" />
          <span>{note}</span>
        </div>
      ) : null}

      {careAlert || historyNote ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {careAlert ? (
            <div className="flex items-center gap-2 rounded-card bg-amber-50 px-3 py-1.5 text-meta text-amber-ink">
              <AlertTriangleIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                <b>Cuidado:</b> {careAlert}
              </span>
            </div>
          ) : null}
          {historyNote ? (
            <div className="flex items-center gap-2 rounded-card bg-amber-50 px-3 py-1.5 text-meta text-amber-ink">
              <span>{historyNote}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {impactNotice ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-card bg-tile-2/80 p-3 text-label leading-snug text-ink-2">
          <ClockIcon className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden="true" />
          <span>{impactNotice}</span>
        </div>
      ) : null}

      <div className="mt-3.5 flex items-center gap-2">
        {whatsappHref || onWhatsApp ? (
          <WhatsAppCircleButton href={whatsappHref} onClick={onWhatsApp} label={`WhatsApp de ${clientName}`} />
        ) : null}
        {secondaryActionLabel ? (
          <ActionButton
            variant="line"
            onClick={onSecondaryAction}
            disabled={secondaryDisabled}
            className="shrink-0"
          >
            {secondaryActionLabel}
          </ActionButton>
        ) : null}
        <ActionButton
          variant={isInService ? 'coral' : 'purple'}
          onClick={onPrimaryAction}
          disabled={primaryDisabled || primaryBusy}
          aria-busy={primaryBusy}
          className="flex-1"
        >
          {primaryActionLabel}
        </ActionButton>
      </div>

      {errorMessage ? (
        <p role="alert" className="mt-2 text-label text-red-ink">
          {errorMessage}
        </p>
      ) : null}
    </Tile>
  )
}
