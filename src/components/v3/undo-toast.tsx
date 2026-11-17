'use client'

import * as React from 'react'
import { MotionConfig, motion } from 'framer-motion'
import { UndoIcon } from 'lucide-react'
import { toast } from 'sonner'

import { focusRing } from './focus'

/** Tempo que o "Desfazer" fica disponível (spec: toda ação reversível mostra Desfazer por 5 s). */
export const UNDO_DURATION_MS = 5000

interface UndoToastBodyProps {
  message: React.ReactNode
  actionLabel: string
  onUndo: () => void
}

function UndoToastBody({ message, actionLabel, onUndo }: UndoToastBodyProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div
        data-slot="v3-undo-toast"
        className="relative flex w-[min(92vw,360px)] items-center gap-3 overflow-hidden rounded-[20px] bg-ink/90 py-2 pr-2 pl-4 text-body-sm text-white shadow-float backdrop-blur-xl"
      >
        <span className="min-w-0 flex-1">{message}</span>
        <button
          type="button"
          onClick={onUndo}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 font-semibold text-purple-100 transition-colors hover:bg-white/10 ${focusRing} focus-visible:ring-offset-ink`}
        >
          <UndoIcon className="size-[15px]" aria-hidden="true" />
          {actionLabel}
        </button>
        <motion.span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-purple-100"
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: UNDO_DURATION_MS / 1000, ease: 'linear' }}
        />
      </div>
    </MotionConfig>
  )
}

/**
 * Aviso escuro com "Desfazer" por 5 s, sobre o sonner. Exige um `<Toaster />` na tela
 * (um só, na moldura). `onUndo` deve chamar um comando de verdade, não só reverter a tela.
 * Devolve o id do aviso para quem precisar fechá-lo antes.
 */
export function toastUndo(message: React.ReactNode, onUndo: () => void, options: { actionLabel?: string } = {}) {
  const actionLabel = options.actionLabel ?? 'Desfazer'
  const id = toast.custom(
    (toastId) => (
      <UndoToastBody
        message={message}
        actionLabel={actionLabel}
        onUndo={() => {
          toast.dismiss(toastId)
          onUndo()
        }}
      />
    ),
    { duration: UNDO_DURATION_MS },
  )
  return id
}
