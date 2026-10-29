'use client'

import * as React from 'react'
import {
  AlertTriangle,
  Banknote,
  Ban,
  Bell,
  CalendarClock,
  CalendarPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { ReadStateView, Sheet3 } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { formatarHa, useNotificacoes, type Notificacao, type NotificacoesVisao } from './notifications'
import { useIsDesktop } from './use-is-desktop'

const ICONE_POR_TIPO: Readonly<Record<string, LucideIcon>> = {
  reserva: CalendarPlus,
  cancelamento: Ban,
  remarcacao: CalendarClock,
  mensagem: AlertTriangle,
  caixa: Banknote,
  repasse: Wallet,
}

function ItemDaLista({ notificacao }: { notificacao: Notificacao }) {
  const Icone = ICONE_POR_TIPO[notificacao.tipo] ?? Bell
  return (
    <li className="flex items-start gap-3 border-b border-hair py-3 first:pt-0 last:border-b-0 last:pb-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-purple-50 text-purple-d" aria-hidden="true">
        <Icone className="size-[17px]" />
      </span>
      <div className="min-w-0 flex-1">
        <b className={cn('block text-[13.5px] leading-tight text-ink', notificacao.lida ? 'font-medium' : 'font-semibold')}>
          {notificacao.titulo}
        </b>
        {notificacao.descricao ? <span className="mt-0.5 block text-xs text-ink-2">{notificacao.descricao}</span> : null}
      </div>
      <span className="shrink-0 pt-0.5 text-xs text-ink-2">{formatarHa(notificacao.ocorridoEm)}</span>
    </li>
  )
}

/** Conteúdo do sino: carregando, vazio ("ainda sem notificações", inclui a rota ainda inexistente), erro com nova tentativa, ou a lista. */
export function ListaDeNotificacoes({ visao }: { visao: NotificacoesVisao }) {
  return (
    <ReadStateView
      state={visao.estado}
      isEmpty={(resposta) => resposta.itens.length === 0}
      empty={{ title: 'Ainda sem notificações', description: 'Quando algo mudar na agenda, avisamos aqui.' }}
      onRetry={visao.refazer}
      errorTitle="Não foi possível carregar as notificações"
      rows={3}
    >
      {(resposta) => (
        <ul aria-label="Notificações" className="rounded-[22px] bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
          {resposta.itens.map((n) => (
            <ItemDaLista key={n.id} notificacao={n} />
          ))}
        </ul>
      )}
    </ReadStateView>
  )
}

interface NotificationBellProps {
  salaoId: string
  className?: string
  /** Lado em que o popover do computador abre. Na barra lateral abre à direita dela. */
  popoverSide?: 'bottom' | 'right'
  /** Sem vidro próprio (dentro da barra lateral, que já é vidro). */
  plano?: boolean
}

/**
 * Sino de notificações. Celular: folha de baixo (`Sheet3`). Computador: popover. Esc fecha os dois.
 * A lista vem de `GET /api/notificacoes` (M4); enquanto a rota não existe (404) mostra "ainda sem notificações".
 */
export function NotificationBell({ salaoId, className, popoverSide = 'bottom', plano = false }: NotificationBellProps) {
  const [aberto, setAberto] = React.useState(false)
  const computador = useIsDesktop()
  const visao = useNotificacoes(salaoId)

  const rotulo = visao.naoLidas > 0 ? `Notificações, ${visao.naoLidas} não lidas` : 'Notificações'
  const botao = (
    <button
      type="button"
      aria-label={rotulo}
      aria-haspopup="dialog"
      aria-expanded={aberto}
      onClick={computador ? undefined : () => setAberto(true)}
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-full text-ink transition-transform active:scale-[.95] motion-reduce:transition-none',
        plano ? 'text-ink-2 hover:bg-ink/5' : 'glass',
        focusRing,
        className,
      )}
    >
      <Bell className="size-5" aria-hidden="true" />
      {visao.naoLidas > 0 ? (
        <span aria-hidden="true" className="absolute top-2 right-2.5 size-2 rounded-full bg-coral ring-2 ring-white" />
      ) : null}
    </button>
  )

  if (!computador) {
    return (
      <>
        {botao}
        <Sheet3
          open={aberto}
          onOpenChange={setAberto}
          title="Notificações"
          description="O que mudou por aqui."
          footer={
            <button
              type="button"
              onClick={() => setAberto(false)}
              className={cn('rounded-full bg-tile-2 text-[15px] font-semibold text-ink', focusRing)}
            >
              Fechar
            </button>
          }
        >
          <ListaDeNotificacoes visao={visao} />
        </Sheet3>
      </>
    )
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>{botao}</PopoverTrigger>
      <PopoverContent
        side={popoverSide}
        align={popoverSide === 'right' ? 'end' : 'start'}
        sideOffset={12}
        aria-label="Notificações"
        className="w-[min(380px,calc(100vw-2rem))] rounded-[22px] border-0 bg-tile p-4 shadow-float ring-1 ring-ink/7"
      >
        <h2 className="mb-3 text-[13px] font-semibold text-ink-2">Notificações</h2>
        <ListaDeNotificacoes visao={visao} />
      </PopoverContent>
    </Popover>
  )
}
