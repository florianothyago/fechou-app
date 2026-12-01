import type { ReactNode } from 'react'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'

const botao = 'inline-flex min-h-11 items-center justify-center rounded-full px-5 text-body-lg font-semibold'

/** Aviso de página inteira (erro e página não encontrada). Nunca recebe a mensagem técnica do erro. */
export function TelaDeAviso({ titulo, texto, onTentarDeNovo }: { titulo: string; texto: ReactNode; onTentarDeNovo?: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-2 px-6 text-center">
      <h1 className="text-title-lg font-semibold tracking-[-0.015em] text-ink">{titulo}</h1>
      <p className="text-body text-ink-2">{texto}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {onTentarDeNovo ? (
          <button type="button" onClick={onTentarDeNovo} className={cn(botao, 'bg-action text-white', focusRing)}>
            Tentar de novo
          </button>
        ) : null}
        {/* Recarrega o documento: depois de um erro, o estado em memória não é confiável. */}
        <a href="/" className={cn(botao, onTentarDeNovo ? 'bg-tile-2 text-ink' : 'bg-action text-white', focusRing)}>
          Voltar ao início
        </a>
      </div>
    </main>
  )
}
