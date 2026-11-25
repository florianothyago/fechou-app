'use client'

import * as React from 'react'
import { LoaderCircleIcon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'

/** Cores da régua do lab (`abc3`): A salão lilás claro, B produto areia, C execução roxo. */
export const COR_A = '#C9C3EE'
export const COR_B = '#E7D2C0'

/** Barra A/B/C proporcional (`.abc3`). B zerado continua com um fio para a ordem não mudar. */
export function BarraABC({
  a,
  b,
  c,
  grande = false,
  className,
}: {
  a: number
  b: number
  c: number
  grande?: boolean
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={`Salão ${a}% · Produto ${b}% · Execução ${c}%`}
      className={cn('flex gap-px overflow-hidden rounded-full', grande ? 'h-2.5 w-full' : 'h-1.5 w-14', className)}
    >
      <i className="block" style={{ flex: a || 0.001, background: COR_A }} />
      <i className="block" style={{ flex: b || 0.001, background: COR_B }} />
      <i className="block bg-purple" style={{ flex: c || 0.001 }} />
    </span>
  )
}

/** Inicial no círculo (o lab usa ilustrações; aqui a inicial, como no restante do app). */
export function Inicial({ nome, tamanho = 26, className }: { nome: string; tamanho?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.42) }}
      className={cn('grid flex-none place-items-center rounded-full bg-purple-100 font-semibold text-purple-ink ring-2 ring-white', className)}
    >
      {nome.trim().charAt(0).toUpperCase()}
    </span>
  )
}

/** Rótulo de grupo dentro do painel (`.t-l`). */
export function Rotulo({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mx-0.5 mt-4 mb-2 text-body-sm font-medium text-ink-2">
      {children}
    </div>
  )
}

const campoBase = cn(
  'h-12 w-full rounded-[14px] bg-white px-4 text-title-sm text-ink shadow-soft ring-1 ring-inset ring-ink/7 placeholder:text-ink-3 disabled:opacity-60',
  focusRing,
)

/** Campo com rótulo em cima (`.field3`). */
export const CampoRotulado = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<'input'> & { rotulo: string; apoio?: React.ReactNode; erro?: string | null }
>(function CampoRotulado({ rotulo, apoio, erro, className, id, ...props }, ref) {
  const gerado = React.useId()
  const campoId = id ?? gerado
  const apoioId = `${campoId}-apoio`
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={campoId} className="mx-0.5 text-body-sm font-medium text-ink-2">
        {rotulo}
      </label>
      <input
        ref={ref}
        id={campoId}
        aria-invalid={erro ? true : undefined}
        aria-describedby={apoio || erro ? apoioId : undefined}
        className={cn(campoBase, erro && 'ring-2 ring-red')}
        {...props}
      />
      {erro ? (
        <small id={apoioId} className="mx-0.5 text-meta text-red-ink">
          {erro}
        </small>
      ) : apoio ? (
        <small id={apoioId} className="mx-0.5 text-meta text-ink-3">
          {apoio}
        </small>
      ) : null}
    </div>
  )
})

/** Botão do lab (`.pbtn`): roxo de ação ou suave. */
export function Botao({
  variante = 'roxo',
  tamanho = 'md',
  carregando = false,
  className,
  children,
  disabled,
  ...props
}: React.ComponentProps<'button'> & { variante?: 'roxo' | 'suave'; tamanho?: 'sm' | 'md'; carregando?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled || carregando}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
        tamanho === 'sm' ? 'min-h-10 px-4 text-body-sm' : 'min-h-[52px] px-6 text-title-sm',
        variante === 'roxo' ? 'bg-action text-white shadow-soft hover:bg-action-h' : 'bg-ink/6 text-ink hover:bg-ink/10',
        focusRing,
        className,
      )}
      {...props}
    >
      {carregando ? <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

/** Escolha que liga/desliga (`.tile[aria-pressed]` do lab). */
export function Opcao({
  ativo,
  className,
  children,
  ...props
}: React.ComponentProps<'button'> & { ativo: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-[14px] px-3 text-body font-medium transition-colors',
        ativo ? 'bg-purple-50 text-purple-ink ring-2 ring-inset ring-purple' : 'bg-white text-ink shadow-soft ring-1 ring-inset ring-ink/7 hover:bg-tile-2',
        focusRing,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/** Erro da escrita com "Tentar de novo" quando a resposta se perdeu. */
export function ErroDeEscrita({
  erro,
  incerto,
  onTentar,
}: {
  erro: string | null
  incerto: boolean
  onTentar: () => void
}) {
  if (!erro && !incerto) return null
  return (
    <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-red-50 px-3.5 py-2.5 text-body-sm text-red-ink">
      <span className="min-w-0 flex-1">
        {incerto ? 'A conexão caiu antes da resposta. Pode ter salvo ou não.' : erro}
      </span>
      {incerto ? (
        <Botao tamanho="sm" variante="suave" onClick={onTentar}>
          Tentar de novo
        </Botao>
      ) : null}
    </div>
  )
}

/** Cabeçalho de aba (`.qh3`): título, apoio e ação à direita. */
export function CabecalhoDaAba({ titulo, apoio, acao }: { titulo: string; apoio: string; acao?: React.ReactNode }) {
  return (
    <div className="mb-3.5 flex items-start gap-3 px-0.5">
      <div className="min-w-0 flex-1">
        <h2 className="text-[16px] font-semibold text-ink">{titulo}</h2>
        <p className="mt-0.5 text-label text-ink-3">{apoio}</p>
      </div>
      {acao}
    </div>
  )
}
