'use client'

import Link from 'next/link'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ShellRoute } from '../model/access'
import { ICONES } from '../model/nav-icons'

export const EM_BREVE = 'em breve'

interface ItemProps {
  item: ShellRoute
  ativo: boolean
}

/**
 * Item sem tela ainda: continua no lugar, aparece apagado e diz "em breve" (nome acessível "Mensagens, em breve").
 * Fica focável de propósito (`aria-disabled`, não `disabled`) para quem usa teclado ou leitor de tela saber que existe.
 */
function Desabilitado({ item, className, children }: { item: ShellRoute; className: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-label={`${item.label}, ${EM_BREVE}`}
      title={`${item.label}: ${EM_BREVE}`}
      data-em-breve="true"
      onClick={(evento) => evento.preventDefault()}
      className={cn(className, 'cursor-not-allowed text-ink-3 opacity-60', focusRing)}
    >
      {children}
    </button>
  )
}

/** Item da barra inferior do celular: ícone 23 px + rótulo 10.5 px, alvo mínimo 44 px. */
export function ItemDaBarra({ item, ativo }: ItemProps) {
  const Icone = ICONES[item.id]
  const base = 'flex min-h-11 min-w-11 flex-col items-center justify-center gap-[3px] rounded-2xl px-1.5 py-1 text-[10.5px] font-medium transition-colors'
  const conteudo = (
    <>
      <Icone className={cn('size-[23px] transition-transform', ativo && '-translate-y-px')} aria-hidden="true" />
      <span>{item.label}</span>
    </>
  )
  if (!item.href) return <Desabilitado item={item} className={base}>{conteudo}</Desabilitado>
  return (
    <Link
      href={item.href}
      aria-current={ativo ? 'page' : undefined}
      className={cn(base, ativo ? 'font-bold text-purple-ink' : 'text-chart-muted hover:text-ink-2', focusRing)}
    >
      {conteudo}
    </Link>
  )
}

/** Botão central redondo (Início). Fora da tela ativa: branco com ícone coral; na ativa: coral com ícone branco. */
export function BotaoCentral({ item, ativo }: ItemProps) {
  const Icone = ICONES[item.id]
  const classe = cn(
    '-mt-[34px] grid size-[60px] shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow,transform] duration-200 ease-pop active:scale-[.92] motion-reduce:transition-none',
    ativo
      ? 'bg-coral text-white shadow-[0_0_0_4px_rgba(242,132,130,.25),0_10px_24px_rgba(242,132,130,.5)]'
      : 'bg-white/90 text-coral-ink shadow-[inset_0_0_0_.5px_var(--hair),0_8px_20px_-8px_rgba(26,28,35,.25)] backdrop-blur-[20px]',
    focusRing,
  )
  if (!item.href) {
    return (
      <Desabilitado item={item} className={classe}>
        <Icone className="size-[26px]" strokeWidth={2.2} aria-hidden="true" />
      </Desabilitado>
    )
  }
  return (
    <Link href={item.href} aria-label={item.label} aria-current={ativo ? 'page' : undefined} className={classe}>
      <Icone className="size-[26px]" strokeWidth={2.2} aria-hidden="true" />
    </Link>
  )
}

/** Item da barra lateral do computador: ícone sempre visível; rótulo aparece quando a barra expande (hover ou foco dentro). */
export function ItemLateral({ item, ativo }: ItemProps) {
  const Icone = ICONES[item.id]
  const base = 'flex h-11 w-full items-center gap-3.5 rounded-[14px] px-3 text-body font-medium whitespace-nowrap transition-colors'
  const conteudo = (
    <>
      <Icone className="size-[21px] shrink-0" aria-hidden="true" />
      <span className="flex items-baseline gap-2 opacity-0 transition-opacity duration-200 group-focus-within/lateral:opacity-100 group-hover/lateral:opacity-100 motion-reduce:transition-none">
        {item.label}
        {!item.href ? <small className="text-[10.5px] font-normal">{EM_BREVE}</small> : null}
      </span>
    </>
  )
  if (!item.href) return <Desabilitado item={item} className={base}>{conteudo}</Desabilitado>
  return (
    <Link
      href={item.href}
      aria-current={ativo ? 'page' : undefined}
      className={cn(base, ativo ? 'bg-purple/16 font-semibold text-purple-ink' : 'text-ink-2 hover:bg-ink/5', focusRing)}
    >
      {conteudo}
    </Link>
  )
}
