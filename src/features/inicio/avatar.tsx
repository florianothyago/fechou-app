import * as React from 'react'

import { cn } from '@/lib/utils'
import { iniciais } from './hoje-model'

const TONS = [
  'bg-purple-100 text-purple-d',
  'bg-coral-50 text-coral-d',
  'bg-green-50 text-green',
  'bg-amber-50 text-amber',
] as const

function tomDe(nome: string): string {
  let soma = 0
  for (const letra of nome) soma += letra.charCodeAt(0)
  return TONS[soma % TONS.length]
}

/** Iniciais em círculo (o lab usa ilustração; foto de cliente não existe no contrato e não é carregada). */
export function Avatar({ nome, tamanho = 36, className }: { nome: string; tamanho?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="inicio-avatar"
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.38) }}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold', tomDe(nome), className)}
    >
      {iniciais(nome)}
    </span>
  )
}
