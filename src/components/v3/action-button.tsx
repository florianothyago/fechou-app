import * as React from 'react'

import { cn } from '@/lib/utils'
import { focusRing } from './focus'

export type ActionButtonVariant = 'coral' | 'purple' | 'soft' | 'line' | 'dark'
export type ActionButtonSize = 'md' | 'sm'

export interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant
  size?: ActionButtonSize
  icon?: React.ReactNode
}

const variantClasses: Record<ActionButtonVariant, string> = {
  coral: 'bg-action-coral text-white shadow-lift hover:bg-action-coral-h',
  purple: 'bg-purple text-white shadow-lift hover:bg-purple-d',
  soft: 'bg-purple-50 text-purple-ink hover:bg-purple-100',
  line: 'bg-tile/85 text-ink ring-1 ring-inset ring-ink/14 hover:bg-tile-2',
  dark: 'bg-ink text-white shadow-lift hover:bg-ink-2',
}

const sizeClasses: Record<ActionButtonSize, string> = {
  md: 'min-h-12 px-5 text-button',
  sm: 'min-h-9 px-3.5 text-label',
}

/** Botão pílula principal ou secundário do kit v3 (.pbtn). */
export function ActionButton({
  variant = 'purple',
  size = 'md',
  icon,
  children,
  className,
  type = 'button',
  ...props
}: ActionButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55',
        variantClasses[variant],
        sizeClasses[size],
        focusRing,
        className,
      )}
      {...props}
    >
      {icon ? <span className="shrink-0 [&_svg]:size-4">{icon}</span> : null}
      <span>{children}</span>
    </button>
  )
}

export interface WhatsAppCircleButtonProps {
  href?: string
  onClick?: () => void
  label?: string
  className?: string
}

function WhatsAppSvg() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  )
}

/** Botão circular de atalho para WhatsApp (.cbtn.wa). */
export function WhatsAppCircleButton({
  href,
  onClick,
  label = 'WhatsApp',
  className,
}: WhatsAppCircleButtonProps) {
  const classes = cn(
    'grid size-11 shrink-0 place-items-center rounded-full bg-green-50 text-green-ink transition-transform hover:bg-green/15 active:scale-95',
    focusRing,
    className,
  )

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={classes}>
        <WhatsAppSvg />
      </a>
    )
  }

  return (
    <button type="button" onClick={onClick} aria-label={label} className={classes}>
      <WhatsAppSvg />
    </button>
  )
}
