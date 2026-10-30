'use client'

import type { Role } from '@/lib/authz'
import { barraLateral, rotaAtiva } from './access'
import { AccountMenu } from './account-menu'
import { ItemLateral } from './nav-item'
import { NotificationBell } from './notification-bell'

/**
 * Barra lateral estreita do computador (lab `side3`): 64 px com só ícones, 220 px com rótulos quando o mouse
 * passa ou o foco entra (`:hover` e `:focus-within`). Fica sobre a página, sem empurrá-la.
 * O sino mora aqui (o cabeçalho de cada tela é da própria tela) e abre o popover para a direita.
 */
export function BarraLateral({ papel, nome, userId, pathname, salaoId }: { papel: Role; nome: string; userId: string; pathname: string; salaoId: string }) {
  const itens = barraLateral(papel)
  return (
    <nav
      aria-label="Módulos"
      data-slot="shell-sidebar"
      className="group/lateral glass fixed top-2.5 bottom-2.5 left-2.5 z-40 flex w-16 flex-col gap-1 overflow-hidden rounded-[22px] px-2.5 py-3 ease-sheet transition-[width] duration-300 focus-within:w-[220px] hover:w-[220px] motion-reduce:transition-none"
    >
      <div className="mb-2.5 flex h-11 items-center gap-3 pl-0.5 font-bold whitespace-nowrap" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/fechou-logo-transparent.png"
          alt=""
          className="size-10 shrink-0 object-contain"
        />
        <span className="text-ink opacity-0 transition-opacity duration-200 group-focus-within/lateral:opacity-100 group-hover/lateral:opacity-100 motion-reduce:transition-none">
          Fechou
        </span>
      </div>
      {itens.map((item) => (
        <ItemLateral key={item.label} item={item} ativo={rotaAtiva(item, pathname)} />
      ))}
      <div className="flex-1" />
      <div className="flex h-11 items-center">
        <NotificationBell salaoId={salaoId} popoverSide="right" plano />
      </div>
      <AccountMenu userId={userId} salaoId={salaoId} nome={nome} papel={papel} side="right" comRotulo />
    </nav>
  )
}
