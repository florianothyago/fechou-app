import * as React from 'react'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'

export interface CircularButtonProps extends React.ComponentProps<'button'> {
  variant?: 'glass' | 'dark'
  notificacao?: boolean
}

/**
 * Botão circular de 42px do lab v3 (.cbtn):
 * Vidro com desfoque e rim light, ou 'dark' com fundo ink e texto branco.
 */
export function CircularButton({
  variant = 'glass',
  notificacao = false,
  className,
  children,
  type = 'button',
  ...props
}: CircularButtonProps) {
  return (
    <button
      type={type}
      className={cn('cbtn', variant === 'dark' && 'dark', focusRing, className)}
      {...props}
    >
      {children}
      {notificacao ? <span aria-hidden="true" className="dot" /> : null}
    </button>
  )
}

export interface StatusDotProps {
  status?: 'online' | 'offline'
  busy?: boolean
  className?: string
}

/**
 * Ponto de status / sincronização do lab v3 (.sdot):
 * Verde para sincronizado / online; âmbar para offline; pulsante quando busy.
 */
export function StatusDot({ status = 'online', busy = false, className }: StatusDotProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'sdot',
        status === 'offline' && 'off',
        busy && 'busy',
        className,
      )}
    />
  )
}

export interface MobileHeaderProps {
  /** Avatar da pessoa usuária (ex.: componente Avatar 42px do Fechou). */
  avatar?: React.ReactNode
  /** Nome ou saudação (ex.: "Rose" ou "Bruna"). */
  nome: string
  /** Texto da data ou período (ex.: "Quarta, 28 out"). */
  dataTexto?: string
  /** Status da sincronização (padrão: "Atualizado agora"). */
  statusTexto?: React.ReactNode
  /** Se o status de rede está offline. */
  offline?: boolean
  /** Se está sincronizando/tentando reconectar. */
  busy?: boolean
  /** Ações à direita (ex.: botões redondos CircularButton para Notificações e Configurações). */
  acoes?: React.ReactNode
  className?: string
}

/**
 * Cabeçalho compacto do Início no celular (lab v3 `.hd2`):
 * Avatar 42px, eyebrow com data e ponto de sincronização .sdot, saudação .ttl ("Bom dia, ...")
 * e botões circulares de ação à direita.
 */
export function MobileHeader({
  avatar,
  nome,
  dataTexto,
  statusTexto = 'Atualizado agora',
  offline = false,
  busy = false,
  acoes,
  className,
}: MobileHeaderProps) {
  return (
    <header className={cn('hd2', className)}>
      {avatar ? <span className="shrink-0">{avatar}</span> : null}
      <div className="grow">
        <div className="eyebrow">
          {dataTexto ? <span>{dataTexto} · </span> : null}
          <span className="inline-flex items-center gap-1.5">
            <StatusDot status={offline ? 'offline' : 'online'} busy={busy} />
            {statusTexto}
          </span>
        </div>
        <h1 className="ttl">Bom dia, {nome}</h1>
      </div>
      {acoes ? <div className="flex items-center gap-2">{acoes}</div> : null}
    </header>
  )
}

export interface MobilePageHeaderProps {
  /** Título principal da tela (ex.: "Agenda", "Ganhos", "Clientes"). */
  titulo: React.ReactNode
  /** Subtítulo de apoio (ex.: "Quarta, 28 de outubro"). */
  subtitulo?: React.ReactNode
  /** Ação à direita (ex.: botão redondo CircularButton com ícone de mais). */
  acao?: React.ReactNode
  className?: string
}

/**
 * Cabeçalho de página interna no celular (lab v3 `.ptitle` + `.psub`):
 * Título grande semibold (26px), subtítulo de apoio (13px text-ink-3)
 * e botão circular opcional à direita.
 */
export function MobilePageHeader({
  titulo,
  subtitulo,
  acao,
  className,
}: MobilePageHeaderProps) {
  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <div className="grow">
        <h1 className="ptitle">{titulo}</h1>
        {subtitulo ? <p className="psub">{subtitulo}</p> : null}
      </div>
      {acao ? <div className="shrink-0 pt-1">{acao}</div> : null}
    </div>
  )
}

export interface MobileBarHeaderProps {
  /** Botão ou ação de voltar à esquerda. */
  voltar?: React.ReactNode
  /** Título centralizado (15px semibold). */
  titulo: React.ReactNode
  /** Subtítulo centralizado (12px text-ink-3). */
  subtitulo?: React.ReactNode
  /** Ação à direita (ex.: WhatsApp ou editar). */
  acao?: React.ReactNode
  className?: string
}

/**
 * Cabeçalho de fluxo detalhado ou modal de tela cheia no celular (lab v3 `.bar3`):
 * Botão de voltar, título e subtítulo centralizados e ação à direita.
 */
export function MobileBarHeader({
  voltar,
  titulo,
  subtitulo,
  acao,
  className,
}: MobileBarHeaderProps) {
  return (
    <header className={cn('bar3', className)}>
      {voltar ? <div className="shrink-0">{voltar}</div> : null}
      <div className="grow">
        <b>{titulo}</b>
        {subtitulo ? <span className="s">{subtitulo}</span> : null}
      </div>
      {acao ? <div className="shrink-0">{acao}</div> : null}
    </header>
  )
}
