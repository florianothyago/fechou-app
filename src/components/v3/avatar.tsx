import * as React from 'react'

import { cn } from '@/lib/utils'
import { iniciais } from '@/features/shared/formato'

const TONS = [
  'bg-purple-100 text-purple-ink',
  'bg-coral-50 text-coral-ink',
  'bg-green-50 text-green-ink',
  'bg-amber-50 text-amber-ink',
] as const

function tomDe(nome: string): string {
  let soma = 0
  for (const letra of nome) soma += letra.charCodeAt(0)
  return TONS[soma % TONS.length]
}

/**
 * Avatar só com as iniciais, montado no aparelho. O nome é dado pessoal (LGPD): nunca vai para um serviço de imagem.
 */
export function Avatar({ nome, tamanho = 36, className }: { nome: string; tamanho?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="inicio-avatar"
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.38) }}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold', tomDe(nome || '?'), className)}
    >
      {iniciais(nome || '?')}
    </span>
  )
}
