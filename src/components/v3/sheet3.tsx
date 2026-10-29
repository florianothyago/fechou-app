'use client'

import * as React from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

import {
  Drawer,
  DrawerDescription,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
} from '@/components/ui/drawer'
import { cn } from '@/lib/utils'
import { useRestoreFocus } from './use-restore-focus'

export interface Sheet3Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  /** Esconde o título visualmente; ele continua no DOM para leitores de tela e para o foco. */
  hideTitle?: boolean
  description?: React.ReactNode
  children?: React.ReactNode
  /** Rodapé fixo (botão principal). O conteúdo acima rola sozinho. */
  footer?: React.ReactNode
  /**
   * `false` trava arrastar, Esc e toque no véu (dado digitado sem salvar ou comando em andamento).
   * Quem usa pede a confirmação antes de virar `true` de novo.
   */
  dismissible?: boolean
  className?: string
}

/**
 * Folha de baixo do celular (lab: cantos 34 px, margem 8 px, alça, véu tinta 32 %), sobre vaul.
 * Foco vai para o título ao abrir e volta ao elemento de origem ao fechar (Radix Dialog por baixo).
 */
export function Sheet3({
  open,
  onOpenChange,
  title,
  hideTitle = false,
  description,
  children,
  footer,
  dismissible = true,
  className,
}: Sheet3Props) {
  const titleRef = React.useRef<HTMLHeadingElement>(null)
  useRestoreFocus(open)

  return (
    <Drawer open={open} onOpenChange={onOpenChange} dismissible={dismissible}>
      <DrawerPortal>
        <DrawerOverlay className="bg-ink/32" />
        <DrawerPrimitive.Content
          data-slot="v3-sheet"
          {...(description ? {} : { 'aria-describedby': undefined })}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            titleRef.current?.focus()
          }}
          className={cn(
            'glass-strong fixed inset-x-2 bottom-2 z-50 flex max-h-[calc(100dvh-1rem)] flex-col rounded-[34px] outline-none',
            className,
          )}
        >
          <div className="px-5 pt-2.5">
            <div aria-hidden="true" className="mx-auto mb-4 h-[5px] w-[38px] rounded-full bg-ink/12" />
            <DrawerTitle
              ref={titleRef}
              tabIndex={-1}
              className={cn(
                'text-[19px] font-semibold tracking-[-0.015em] text-ink outline-none',
                hideTitle && 'sr-only',
              )}
            >
              {title}
            </DrawerTitle>
            {description ? (
              <DrawerDescription className="mt-1.5 mb-4 text-[13.5px] leading-normal text-ink-2">
                {description}
              </DrawerDescription>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5">{children}</div>
          {footer ? (
            <div className="shrink-0 px-5 pt-1 pb-5 [&_button]:min-h-12 [&_button]:w-full">{footer}</div>
          ) : null}
        </DrawerPrimitive.Content>
      </DrawerPortal>
    </Drawer>
  )
}
