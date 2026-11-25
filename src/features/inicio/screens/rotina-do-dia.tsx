import * as React from 'react'
import { primeiroNome } from '@/features/shared/formato'
import Link from 'next/link'
import { AlertTriangleIcon, CalendarDaysIcon, CheckIcon, ClockIcon, MessageCircleIcon, ScissorsIcon, SparklesIcon, UserXIcon, UsersIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { BotaoComando } from '@/features/agenda'
import { type IconeRotina, type ItemRotina, type Rotina, type SecaoRotina } from '../model/hoje-model'

const ICONES: Record<IconeRotina, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>> = {
  users: UsersIcon,
  alert: AlertTriangleIcon,
  clock: ClockIcon,
  scissors: ScissorsIcon,
  userx: UserXIcon,
  spark: SparklesIcon,
  check: CheckIcon,
  cal: CalendarDaysIcon,
  wa: MessageCircleIcon,
}

const botaoAcao =
  'inline-flex min-h-11 items-center justify-center rounded-full px-4 text-body-sm font-semibold transition-[transform,background-color] duration-200 ease-standard active:scale-[.97] motion-reduce:transition-none md:min-h-9'

function Item({ item, onAbrir, scope }: { item: ItemRotina; onAbrir: (agendamentoId: string) => void; scope: CommandScope | null }) {
  const Icone = ICONES[item.icone]
  const feito = item.estado === 'feito'
  return (
    <li data-estado={item.estado} className="flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]',
          feito ? 'border-green bg-green text-white' : item.estado === 'info' ? 'border-transparent' : 'border-ink/20',
        )}
      >
        {feito ? <CheckIcon className="size-3" strokeWidth={3} /> : null}
      </span>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile-2 text-ink-2">
        <Icone className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <b className={cn('block text-button leading-snug font-semibold text-ink', feito && 'font-medium text-ink-2')}>{item.titulo}</b>
        {item.sub ? <span className="block truncate text-label text-ink-2">{item.sub}</span> : null}
      </div>
      {item.acao?.tipo === 'confirmar' ? (
        <span className="flex shrink-0 items-start gap-2">
          {item.acao.whatsapp ? (
            <a
              href={item.acao.whatsapp}
              target="_blank"
              rel="noreferrer"
              aria-label={`Pedir confirmação a ${item.acao.clienteNome} no WhatsApp`}
              className={cn(botaoAcao, 'gap-1.5 bg-tile-2 text-ink hover:bg-ink/10', focusRing)}
            >
              <MessageCircleIcon className="size-3.5" aria-hidden="true" />
              {primeiroNome(item.acao.clienteNome)}
            </a>
          ) : null}
          <BotaoComando
            acao="confirmar"
            agendamentoId={item.acao.agendamentoId}
            scope={scope}
            rotulo="Confirmou"
            rotuloAcessivel={`${item.acao.clienteNome} confirmou`}
            className="bg-action text-white hover:bg-action-h"
            aoConfirmar={() => toast(`${primeiroNome((item.acao as { clienteNome: string }).clienteNome)} confirmou`)}
          />
        </span>
      ) : item.acao?.tipo === 'abrir' ? (
        <button
          type="button"
          onClick={() => onAbrir((item.acao as { agendamentoId: string }).agendamentoId)}
          className={cn(botaoAcao, item.acao.rotulo.startsWith('Fechar') ? 'bg-action-coral text-white hover:bg-action-coral-h' : 'bg-tile-2 text-ink hover:bg-ink/10', focusRing)}
        >
          {item.acao.rotulo}
        </button>
      ) : item.acao?.tipo === 'agenda' ? (
        <Link
          href="/agenda"
          className={cn(botaoAcao, item.estado === 'aberto' ? 'bg-action text-white hover:bg-action-h' : 'bg-tile-2 text-ink hover:bg-ink/10', focusRing)}
        >
          {item.acao.rotulo}
        </Link>
      ) : null}
    </li>
  )
}

function Secao({ secao, onAbrir, scope }: { secao: SecaoRotina; onAbrir: (agendamentoId: string) => void; scope: CommandScope | null }) {
  const id = `rotina-${secao.id}`
  return (
    <Tile
      as="section"
      aria-labelledby={id}
      data-atual={secao.atual}
      className={cn('p-0', secao.atual && 'ring-[1.5px] ring-purple/45')}
    >
      <header className="flex items-baseline gap-2 px-4 pt-4 pb-2.5">
        <h3 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{secao.titulo}</h3>
        <span className={cn('text-meta', secao.atual ? 'font-semibold text-purple-ink' : 'text-ink-3')}>{secao.quando}</span>
        {secao.total > 0 ? (
          <em className="ml-auto text-meta font-semibold text-ink-2 not-italic">
            {secao.feitos} de {secao.total}
          </em>
        ) : null}
      </header>
      <ul>
        {secao.itens.map((item) => (
          <Item key={item.id} item={item} onAbrir={onAbrir} scope={scope} />
        ))}
      </ul>
    </Tile>
  )
}

/** Rotina do dia: abrir, durante e fechar (lab `v3-desk.js` `Rotina`). O momento atual ganha o contorno roxo. */
export function RotinaDoDia({ rotina, onAbrir, scope }: { rotina: Rotina; onAbrir: (agendamentoId: string) => void; scope: CommandScope | null }) {
  return (
    <div data-slot="inicio-rotina" className="flex flex-col gap-3.5">
      {rotina.secoes.map((secao) => (
        <Secao key={secao.id} secao={secao} onAbrir={onAbrir} scope={scope} />
      ))}
    </div>
  )
}
