import * as React from 'react'
import { MonitorIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Aviso de ação que só existe no computador (lab: `.ban` "Ajustes completos no computador").
 * É texto, nunca botão: no celular não há controle que não faz nada.
 */
export function AvisoComputador({ titulo, children, className }: { titulo: string; children?: React.ReactNode; className?: string }) {
  return (
    <div
      role="note"
      data-slot="gm-aviso-computador"
      className={cn('glass flex items-start gap-3 rounded-[22px] py-3 pr-4 pl-3.5', className)}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-purple-50 text-purple-d">
        <MonitorIcon className="size-[17px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-[13.5px] leading-tight font-semibold text-ink">{titulo}</b>
        {children ? <span className="mt-0.5 block text-[12.5px] text-ink-2">{children}</span> : null}
      </div>
    </div>
  )
}
