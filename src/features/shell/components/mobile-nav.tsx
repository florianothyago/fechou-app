'use client'

import Link from 'next/link'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { Role } from '@/lib/authz'
import { AccountMenu } from '../screens/account-menu'
import { atalhosTopoCelular, barraCelular, rotaAtiva } from '../model/access'
import { ICONES } from '../model/nav-icons'
import { BotaoCentral, ItemDaBarra } from './nav-item'
import { NotificationBell } from '../screens/notification-bell'

/**
 * Barra inferior em vidro do celular: dois itens, botão central (Início) e mais um ou dois itens.
 * Profissional: Agenda · Ganhos · [Início] · Histórico · Perfil. Gestora: Agenda · Clientes · [Início] · Mensagens · Financeiro.
 */
export function BarraInferior({ papel, pathname }: { papel: Role; pathname: string }) {
  const { esquerda, centro, direita } = barraCelular(papel)
  return (
    <nav
      aria-label="Navegação"
      data-slot="shell-bottom-nav"
      className="nav fixed left-3.5 right-3.5 bottom-[max(22px,env(safe-area-inset-bottom))] z-50 mx-auto grid h-[70px] max-w-[402px] grid-cols-[1fr_1fr_78px_1fr_1fr] items-center px-1.5"
    >
      {esquerda.map((item) => (
        <ItemDaBarra key={item.label} item={item} ativo={rotaAtiva(item, pathname)} />
      ))}
      <div className="relative z-[3] flex w-[78px] shrink-0 justify-center">
        <BotaoCentral item={centro} ativo={rotaAtiva(centro, pathname)} />
      </div>
      {direita.map((item) => (
        <ItemDaBarra key={item.label} item={item} ativo={rotaAtiva(item, pathname)} />
      ))}
    </nav>
  )
}

/**
 * Faixa curta no alto do celular com os atalhos de Cadastros e Configurações para a gestora,
 * sino de notificações e avatar da conta.
 * Rola junto com a página; o logo do Fechou não aparece no celular (padrão estrito do lab v3).
 */
export function FaixaDoTopo({ papel, pathname, salaoId, userId, nome }: { papel: Role; pathname: string; salaoId: string; userId: string; nome: string }) {
  const atalhos = atalhosTopoCelular(papel)
  return (
    <div
      data-slot="shell-top-bar"
      className="flex items-center justify-between gap-2 px-[18px] pt-[max(0.5rem,env(safe-area-inset-top))] pb-1"
    >
      <div className="flex min-w-0 items-center gap-2">
        {atalhos.map((item) => {
          const Icone = ICONES[item.id]
          const ativo = rotaAtiva(item, pathname)
          return item.href ? (
            <Link
              key={item.id}
              href={item.href}
              aria-label={item.label}
              aria-current={ativo ? 'page' : undefined}
              className={cn(
                'cbtn text-ink transition-transform active:scale-[.94] motion-reduce:transition-none',
                ativo ? 'text-purple-ink' : 'text-ink-2',
                focusRing,
              )}
            >
              <Icone className="size-5" aria-hidden="true" />
            </Link>
          ) : null
        })}
      </div>
      <div className="flex items-center gap-2">
        <NotificationBell salaoId={salaoId} />
        <AccountMenu userId={userId} salaoId={salaoId} nome={nome} papel={papel} />
      </div>
    </div>
  )
}
