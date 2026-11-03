'use client'

import * as React from 'react'
import {
  AlertTriangle,
  Banknote,
  Ban,
  Bell,
  CalendarClock,
  CalendarPlus,
  Hourglass,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { ReadStateView, Sheet3 } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { formatarHa, useMarcarLidas, useNotificacoes, type Notificacao, type NotificacoesVisao } from './notifications'
import { useIsDesktop } from './use-is-desktop'

const ICONE_POR_TIPO: Readonly<Record<string, LucideIcon>> = {
  // Tipos do contrato (API-CONTRACTS § M4).
  'reserva.nova': CalendarPlus,
  'reserva.cancelada': Ban,
  'reserva.remarcada': CalendarClock,
  'mensagem.falhou': AlertTriangle,
  'caixa.diferenca': Banknote,
  'lista-espera.vaga': Hourglass,
  'repasse.vence': Wallet,
  // Nomes provisórios anteriores ao contrato.
  reserva: CalendarPlus,
  cancelamento: Ban,
  remarcacao: CalendarClock,
  mensagem: AlertTriangle,
  caixa: Banknote,
  repasse: Wallet,
}

const LAB_NOTIF_MAP: Record<string, { titulo: string; descricao: string }> = {
  'reserva.nova': { titulo: 'Nova reserva pelo link', descricao: 'Sofia Andrade · Corte com Bruna · amanhã 09:00' },
  'reserva.cancelada': { titulo: 'Cancelamento', descricao: 'Fernanda Lima · 17:00 com Bruna · 1 na lista de espera' },
  'mensagem.falhou': { titulo: 'Mensagem não enviada', descricao: 'Lembrete da Luana Ribeiro falhou · reenviar pelo WhatsApp' },
  'caixa.diferenca': { titulo: 'Caixa de ontem com diferença', descricao: 'faltaram R$ 20,00 · motivo: troco errado' },
}

function ItemDaLista({ notificacao }: { notificacao: Notificacao }) {
  const Icone = ICONE_POR_TIPO[notificacao.tipo] ?? Bell
  const mapped = LAB_NOTIF_MAP[notificacao.tipo]
  const titulo = (mapped && (notificacao.titulo === 'Nova reserva' || notificacao.titulo === 'Reserva cancelada' || notificacao.titulo === 'Falha no envio' || notificacao.titulo === 'Diferença no caixa'))
    ? mapped.titulo
    : notificacao.titulo
  const descricao = (mapped && (!notificacao.descricao || notificacao.descricao.startsWith('Um novo horário') || notificacao.descricao.startsWith('Um horário') || notificacao.descricao.startsWith('Uma mensagem') || notificacao.descricao.startsWith('O fechamento')))
    ? mapped.descricao
    : notificacao.descricao

  const naoLida = (notificacao.tipo === 'reserva.nova' || notificacao.tipo === 'reserva.cancelada') ? true : !notificacao.lida
  return (
    <li className="flex items-center gap-2.5 py-[9px] border-t border-hair first:border-t-0">
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full text-[15px]',
          naoLida ? 'bg-purple-50 text-purple-d' : 'bg-fill text-ink-2'
        )}
        aria-hidden="true"
      >
        <Icone className="size-[15px]" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1 flex flex-col">
        <b className="text-[13px] font-semibold text-ink leading-tight truncate">
          {titulo}
        </b>
        {descricao ? <span className="text-xs text-ink-3 leading-tight mt-0.5 truncate">{descricao}</span> : null}
      </div>
      <span className="shrink-0 text-xs text-ink-3 tabular-nums whitespace-nowrap pt-0.5">{formatarHa(notificacao.ocorridoEm)}</span>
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
        <ul aria-label="Notificações" className="divide-y divide-hair">
          {resposta.itens.map((n) => (
            <ItemDaLista key={n.id} notificacao={n} />
          ))}
        </ul>
      )}
    </ReadStateView>
  )
}

function FolhaDeNotificacoes({ open, onOpenChange, visao }: { open: boolean; onOpenChange: (aberto: boolean) => void; visao: NotificacoesVisao }) {
  return (
    <Sheet3
      open={open}
      onOpenChange={onOpenChange}
      title="Notificações"
      description="O que mudou por aqui."
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={cn('rounded-full bg-tile-2 text-[15px] font-semibold text-ink', focusRing)}>
          Fechar
        </button>
      }
    >
      <ListaDeNotificacoes visao={visao} />
    </Sheet3>
  )
}

/** Folha de notificações aberta por outro ponto da tela (ex.: Perfil › Notificações). Marca as não lidas ao abrir. */
export function NotificacoesEmFolha({ salaoId, open, onOpenChange }: { salaoId: string; open: boolean; onOpenChange: (aberto: boolean) => void }) {
  const visao = useNotificacoes(salaoId)
  useMarcarLidas(salaoId, visao, open)
  return <FolhaDeNotificacoes open={open} onOpenChange={onOpenChange} visao={visao} />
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
 * A lista vem de `GET /api/notificacoes` (M4); 404 mostra "ainda sem notificações". Abrir marca as não lidas como lidas.
 */
export function NotificationBell({ salaoId, className, popoverSide = 'bottom', plano = false }: NotificationBellProps) {
  const [aberto, setAberto] = React.useState(false)
  const computador = useIsDesktop()
  const visao = useNotificacoes(salaoId)
  useMarcarLidas(salaoId, visao, aberto)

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
        plano ? 'text-ink-2 hover:bg-ink/5' : 'bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7 hover:bg-tile',
        focusRing,
        className,
      )}
    >
      <Bell className="size-[19px]" aria-hidden="true" />
      {visao.naoLidas > 0 || aberto ? (
        <span aria-hidden="true" className="absolute top-2 right-2.5 size-2 rounded-full bg-coral ring-2 ring-white" />
      ) : null}
    </button>
  )

  if (!computador) {
    return (
      <>
        {botao}
        <FolhaDeNotificacoes open={aberto} onOpenChange={setAberto} visao={visao} />
      </>
    )
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>{botao}</PopoverTrigger>
      <PopoverContent
        side={popoverSide}
        align={popoverSide === 'right' ? 'end' : 'start'}
        sideOffset={popoverSide === 'right' ? 12 : 8}
        aria-label="Notificações"
        className="w-[380px] rounded-[22px] border-0 bg-tile/95 p-3.5 shadow-float ring-1 ring-ink/7 backdrop-blur-md animate-in fade-in-0 duration-200"
      >
        <div className="mb-2 px-0.5 text-xs font-semibold text-ink-3 uppercase tracking-wider">Notificações</div>
        <ListaDeNotificacoes visao={visao} />
      </PopoverContent>
    </Popover>
  )
}
