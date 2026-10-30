'use client'

import Link from 'next/link'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { Role } from '@/lib/authz'
import { AccountMenu } from './account-menu'
import { atalhosTopoCelular, barraCelular, rotaAtiva } from './access'
import { ICONES } from './nav-icons'
import { BotaoCentral, ItemDaBarra } from './nav-item'
import { NotificationBell } from './notification-bell'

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
      className="glass fixed inset-x-3.5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex h-[70px] max-w-md items-center rounded-full px-1.5"
    >
      <div className="flex min-w-0 flex-1 items-center justify-around">
        {esquerda.map((item) => (
          <ItemDaBarra key={item.label} item={item} ativo={rotaAtiva(item, pathname)} />
        ))}
      </div>
      <div className="relative z-[3] mx-1 flex w-[78px] shrink-0 justify-center">
        <BotaoCentral item={centro} ativo={rotaAtiva(centro, pathname)} />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-around">
        {direita.map((item) => (
          <ItemDaBarra key={item.label} item={item} ativo={rotaAtiva(item, pathname)} />
        ))}
      </div>
    </nav>
  )
}

/**
 * Faixa curta no alto do celular com o sino e, para a gestora, os atalhos de Cadastros e Configurações
 * (a barra inferior só tem cinco lugares). Rola junto com a página, como o cabeçalho do lab.
 */
export function FaixaDoTopo({ papel, pathname, salaoId, userId, nome }: { papel: Role; pathname: string; salaoId: string; userId: string; nome: string }) {
  const atalhos = atalhosTopoCelular(papel)
  return (
    <div
      data-slot="shell-top-bar"
      className="flex items-center justify-between gap-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/fechou-logo-transparent.png"
        alt=""
        aria-hidden="true"
        className="size-9 shrink-0 object-contain"
      />
      <div className="flex items-center gap-2">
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
                'glass grid size-11 place-items-center rounded-full transition-transform active:scale-[.95] motion-reduce:transition-none',
                ativo ? 'text-purple-d' : 'text-ink',
                focusRing,
              )}
            >
              <Icone className="size-5" aria-hidden="true" />
            </Link>
          ) : null
        })}
        <NotificationBell salaoId={salaoId} />
        <AccountMenu userId={userId} salaoId={salaoId} nome={nome} papel={papel} />
      </div>
    </div>
  )
}
