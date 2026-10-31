import * as React from 'react'

import { cn } from '@/lib/utils'

export type TileVariant = 'glass' | 'solid' | 'muted' | 'accent'

export interface TileProps extends React.ComponentProps<'div'> {
  /**
   * `glass`: vidro neutro translúcido (lab `.tile` com desfoque e rim light).
   * `solid`: opaca (tabelas, listas largas, cartões de gráfico).
   * `muted`: fundo `tile-2`, sem sombra (cartão secundário do lab, `.tile.alt`).
   * `accent`: destaque de vidro colorido em degradê (lab `.tile.gl`, um por tela).
   */
  variant?: TileVariant
  as?: 'div' | 'section' | 'article'
}

const variants: Record<TileVariant, string> = {
  glass: 'glass',
  solid: 'bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7',
  muted: 'bg-tile-2',
  accent: 'gl text-white',
}

export function Tile({ variant = 'solid', as: Tag = 'div', className, ...props }: TileProps) {
  return (
    <Tag
      data-slot="v3-tile"
      data-variant={variant}
      className={cn('relative overflow-hidden rounded-tile p-4', variants[variant], className)}
      {...props}
    />
  )
}
