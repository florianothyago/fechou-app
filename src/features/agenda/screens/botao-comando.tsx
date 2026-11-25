'use client'

import * as React from 'react'
import { Loader2Icon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { mensagemDeErro } from '../model/comando-agenda'
import { useComandoAgenda, type AcaoDeAgenda } from '../hooks/use-comando-agenda'

export interface BotaoComandoProps {
  acao: AcaoDeAgenda
  agendamentoId: string
  scope: CommandScope | null
  /** Texto do botão parado. */
  rotulo: React.ReactNode
  /** Roda depois do recibo confirmado (aviso, fechar painel). */
  aoConfirmar?: () => void
  className?: string
  /** `aria-label` quando o texto sozinho não identifica a cliente (ex.: "Chegou" em várias linhas). */
  rotuloAcessivel?: string
  icone?: React.ReactNode
}

/** Botão de comando com estados: parado, enviando, incerto ("Tentar de novo") e recusado (mensagem abaixo). */
export function BotaoComando({ acao, agendamentoId, scope, rotulo, aoConfirmar, className, rotuloAcessivel, icone }: BotaoComandoProps) {
  const { controlador, executar, ocupado, incerto, recusado } = useComandoAgenda(acao, agendamentoId, scope, aoConfirmar)
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={ocupado || !scope}
        aria-busy={controlador.status === 'sending'}
        aria-label={rotuloAcessivel}
        onClick={() => void (incerto ? controlador.retry() : executar())}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-[transform,background-color] duration-200 ease-standard active:scale-[.97] disabled:opacity-60 motion-reduce:transition-none md:min-h-9',
          focusRing,
          className,
        )}
      >
        {controlador.status === 'sending' ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : icone}
        {incerto ? 'Tentar de novo' : rotulo}
      </button>
      {recusado || (incerto && controlador.error) ? (
        <span role="alert" className="max-w-[26ch] text-right text-caption text-red-ink">
          {mensagemDeErro(recusado ?? controlador.error)}
        </span>
      ) : null}
    </span>
  )
}
