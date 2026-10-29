'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { XIcon } from 'lucide-react'

import { Sheet, SheetClose, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { focusRing } from './focus'
import { useRestoreFocus } from './use-restore-focus'

export interface SidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  /** Rodapé fixo do painel (ações). */
  footer?: React.ReactNode
  /** Rótulo do botão de fechar. */
  closeLabel?: string
  className?: string
}

/**
 * Painel lateral do computador, sobre `ui/sheet` (Radix Dialog). Sobrepõe à direita sem empurrar a
 * tabela; largura entre 400 e 520 px; vidro forte só no cabeçalho e conteúdo opaco.
 * Abrir outro item: troque o `children` com o painel aberto (não empilha).
 */
export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  closeLabel = 'Fechar',
  className,
}: SidePanelProps) {
  useRestoreFocus(open)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="v3-side-panel-overlay"
          className="fixed inset-0 z-50 bg-ink/32 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          data-slot="v3-side-panel"
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col bg-tile shadow-float outline-none',
            'sm:w-[clamp(400px,40vw,520px)] sm:rounded-l-panel',
            'ease-sheet data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=closed]:slide-out-to-right',
            'data-[state=open]:animate-in data-[state=open]:duration-[400ms] data-[state=open]:slide-in-from-right',
            className,
          )}
        >
          <header className="glass-strong sticky top-0 z-10 flex shrink-0 items-start gap-3 px-5 py-4 sm:rounded-tl-panel">
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-[19px] font-semibold tracking-[-0.015em] text-ink">{title}</SheetTitle>
              {description ? (
                <SheetDescription className="mt-1 text-[13.5px] text-ink-2">{description}</SheetDescription>
              ) : null}
            </div>
            <SheetClose
              className={cn(
                'grid size-11 shrink-0 place-items-center rounded-full bg-ink/6 text-ink-2 transition-colors hover:bg-ink/10 md:size-10',
                focusRing,
              )}
            >
              <XIcon className="size-4" aria-hidden="true" />
              <span className="sr-only">{closeLabel}</span>
            </SheetClose>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <footer className="shrink-0 border-t border-hair px-5 py-4">{footer}</footer> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Sheet>
  )
}
