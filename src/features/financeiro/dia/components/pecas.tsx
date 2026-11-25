import * as React from 'react'
import { BanknoteIcon, CreditCardIcon, DiamondIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { Forma } from '../api/caixa-contract'

/** Ícones do lab: cédula para dinheiro, losango para Pix, cartão para débito e crédito. */
export function IconeForma({ forma }: { forma: Forma }) {
  if (forma === 'dinheiro') return <BanknoteIcon aria-hidden="true" />
  if (forma === 'pix') return <DiamondIcon aria-hidden="true" />
  return <CreditCardIcon aria-hidden="true" />
}

export function CirculoIcone({ children, claro = false }: { children: React.ReactNode; claro?: boolean }) {
  return (
    <span
      className={cn(
        'grid size-10 place-items-center rounded-full border [&_svg]:size-[18px]',
        claro ? 'border-white/45 text-white' : 'border-ink/14 bg-white/55 text-ink-2',
      )}
    >
      {children}
    </span>
  )
}

/** Faixa de aviso do lab (`.ban`): ícone redondo, título e linha de apoio, ação opcional à direita. */
export function Faixa({
  icone,
  tom,
  titulo,
  children,
  acao,
  className,
}: {
  icone: React.ReactNode
  tom: 'roxo' | 'ok' | 'alerta' | 'coral'
  titulo: React.ReactNode
  children?: React.ReactNode
  acao?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3 rounded-[22px] bg-tile/90 py-3 pr-3 pl-3.5 shadow-lift ring-1 ring-inset ring-ink/7', className)}>
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[18px]',
          tom === 'roxo'
            ? 'bg-purple-50 text-purple-ink'
            : tom === 'ok'
              ? 'bg-green-50 text-green-ink'
              : tom === 'coral'
                ? 'bg-coral-50 text-coral-ink'
                : 'bg-amber-50 text-amber-ink',
        )}
      >
        {icone}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-body leading-tight font-semibold text-ink">{titulo}</b>
        {children ? <span className="mt-0.5 block text-meta text-ink-3">{children}</span> : null}
      </div>
      {acao}
    </div>
  )
}

/** `HH:MM` de um instante ISO no fuso do salão. */
export function horaNoFuso(iso: string, timeZone: string | null): string {
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: timeZone ?? 'America/Sao_Paulo' }).format(new Date(iso))
}

/** `28/10 19:40` de um instante ISO no fuso do salão. */
export function diaHoraNoFuso(iso: string, timeZone: string | null): string {
  const d = new Date(iso)
  const zona = timeZone ?? 'America/Sao_Paulo'
  const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: zona }).format(d)
  return `${dia} ${horaNoFuso(iso, timeZone)}`
}
