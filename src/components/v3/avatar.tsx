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

/** Avatar com ilustração Notionists do lab (Dicebear) e fallback para iniciais. */
export function Avatar({ nome, tamanho = 36, className }: { nome: string; tamanho?: number; className?: string }) {
  const [erro, setErro] = React.useState(false)
  const seed = React.useMemo(() => encodeURIComponent(nome || ''), [nome])
  const src = `https://api.dicebear.com/9.x/notionists/svg?seed=${seed}&backgroundColor=e7e1f8,fde3e2,f3ead8,dff1e8`

  if (erro || !nome) {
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

  return (
    <span
      aria-hidden="true"
      data-slot="inicio-avatar"
      style={{ width: tamanho, height: tamanho }}
      className={cn('relative inline-flex shrink-0 overflow-hidden rounded-full', className)}
    >
      <img
        src={src}
        alt=""
        width={tamanho}
        height={tamanho}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
        onError={() => setErro(true)}
      />
    </span>
  )
}
