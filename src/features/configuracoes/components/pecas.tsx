'use client'

import * as React from 'react'
import { LoaderCircleIcon } from 'lucide-react'

import { PillTag, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { SalvarSecao } from '../use-configuracoes'

/** Cartão opaco de ajustes (`.cfgc3` do lab): vidro só na moldura, nunca em formulário. */
export function Cartao({
  titulo,
  children,
  className,
  rodape,
}: {
  titulo?: React.ReactNode
  children: React.ReactNode
  className?: string
  rodape?: React.ReactNode
}) {
  return (
    <Tile variant="solid" as="section" className={cn('px-[18px] py-4', className)}>
      {titulo ? <h3 className="mb-1.5 flex items-center gap-2 text-[15px] font-semibold text-ink">{titulo}</h3> : null}
      {children}
      {rodape}
    </Tile>
  )
}

/** Linha título + apoio à esquerda, controle à direita (`.cfgr3`). */
export function Linha({
  titulo,
  apoio,
  children,
  id,
}: {
  titulo: React.ReactNode
  apoio?: React.ReactNode
  children?: React.ReactNode
  id?: string
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 border-b border-hair py-2.5 last:border-b-0">
      <div className="min-w-0 flex-1 basis-48">
        <b id={id} className="block text-[13.5px] font-semibold text-ink">
          {titulo}
        </b>
        {apoio ? <span className="block text-[11.5px] text-ink-3">{apoio}</span> : null}
      </div>
      {children}
    </div>
  )
}

export function CabecalhoDaSecao({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">{titulo}</h2>
      <p className="mt-0.5 text-[13px] text-ink-2">{descricao}</p>
    </div>
  )
}

export const campoClasses = cn(
  'h-10 rounded-[10px] border border-ink/14 bg-white px-2.5 text-[13px] text-ink placeholder:text-ink-3 disabled:opacity-60',
  focusRing,
)

export const Campo = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(function Campo(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(campoClasses, 'w-[220px] max-w-full', className)} {...props} />
})

/** Interruptor do lab (`.toggle3`): botão `role="switch"` com alvo de 44 px de altura. */
export function Interruptor({
  ligado,
  onChange,
  rotulo,
}: {
  ligado: boolean
  onChange: (valor: boolean) => void
  rotulo: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => onChange(!ligado)}
      className={cn(
        'relative inline-flex h-[29px] w-12 flex-none items-center rounded-full transition-colors duration-250 ease-standard',
        ligado ? 'bg-purple' : 'bg-ink/18',
        focusRing,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-0.5 left-0.5 size-[25px] rounded-full bg-white shadow-soft transition-transform duration-300 ease-sheet motion-reduce:transition-none',
          ligado && 'translate-x-[19px]',
        )}
      />
    </button>
  )
}

/** Atalhos de valor (`.segs3`): preenchem o campo ao lado; o campo continua livre para outro valor. */
export function Atalhos<T extends number>({
  opcoes,
  valor,
  onChange,
  rotulo,
}: {
  opcoes: ReadonlyArray<readonly [T, string]>
  valor: number | null
  onChange: (valor: T) => void
  rotulo: string
}) {
  return (
    <div role="group" aria-label={rotulo} className="inline-flex flex-wrap gap-1">
      {opcoes.map(([v, texto]) => (
        <button
          key={v}
          type="button"
          aria-pressed={valor === v}
          onClick={() => onChange(v)}
          className={cn(
            'min-h-8 rounded-full px-2.5 text-[12px] font-medium transition-colors',
            valor === v ? 'bg-action text-white' : 'bg-ink/6 text-ink-2 hover:bg-ink/10',
            focusRing,
          )}
        >
          {texto}
        </button>
      ))}
    </div>
  )
}

/** Campo de número inteiro com unidade. `onChange(null)` quando o texto não é um inteiro (o botão Salvar trava). */
export function CampoNumero({
  valor,
  onChange,
  unidade,
  rotulo,
}: {
  valor: number | null
  onChange: (valor: number | null) => void
  unidade: string
  rotulo: string
}) {
  const [texto, setTexto] = React.useState<string | null>(null)
  const mostrado = texto ?? (valor === null ? '' : String(valor))
  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        type="text"
        inputMode="numeric"
        aria-label={rotulo}
        value={mostrado}
        onChange={(e) => {
          const bruto = e.target.value
          setTexto(bruto)
          onChange(/^-?\d+$/.test(bruto.trim()) ? Number(bruto.trim()) : null)
        }}
        onBlur={() => setTexto(null)}
        className={cn(campoClasses, 'w-20 text-center')}
      />
      <span className="text-[12px] text-ink-3">{unidade}</span>
    </span>
  )
}

/** Faixa de salvar da seção: aparece com rascunho, mostra o erro do servidor e a incerteza de rede. */
export function BarraSalvar({
  sujo,
  podeSalvar,
  estado,
  onSalvar,
  onDescartar,
}: {
  sujo: boolean
  podeSalvar: boolean
  estado: SalvarSecao
  onSalvar: () => void
  onDescartar: () => void
}) {
  const visivel = sujo || estado.erro !== null || estado.incerto || estado.enviando
  if (!visivel) return null
  return (
    <div
      data-slot="cfg-barra-salvar"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-hair pt-3"
    >
      <div className="min-w-0 flex-1 basis-56" aria-live="polite">
        {estado.erro ? (
          <p role="alert" className="text-[13px] font-medium text-red">
            {estado.erro}
          </p>
        ) : null}
        {estado.incerto ? (
          <p className="text-[12.5px] text-ink-2">
            Não deu para confirmar se salvou. Tente de novo: é a mesma tentativa, nada será duplicado.
          </p>
        ) : estado.enviando ? (
          <p className="text-[12.5px] text-ink-2">Salvando…</p>
        ) : sujo && !estado.erro ? (
          <p className="text-[12.5px] text-ink-2">Alterações ainda não salvas.</p>
        ) : null}
      </div>
      <div className="flex gap-2">
        {estado.incerto ? (
          <button
            type="button"
            onClick={estado.tentarDeNovo}
            className={cn('inline-flex min-h-10 items-center rounded-full bg-action px-4 text-[13px] font-semibold text-white', focusRing)}
          >
            Tentar de novo
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onDescartar}
              disabled={!sujo || estado.ocupado}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-ink disabled:opacity-50',
                focusRing,
              )}
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={onSalvar}
              disabled={!sujo || !podeSalvar || estado.ocupado}
              className={cn(
                'inline-flex min-h-10 items-center gap-2 rounded-full bg-action px-4 text-[13px] font-semibold text-white disabled:opacity-50',
                focusRing,
              )}
            >
              {estado.enviando ? <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
              Salvar
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/** Faixa "Em breve": a seção existe no layout, mas o backend ainda não; nada de formulário quebrado. */
export function EmBreve({ children = 'Em breve' }: { children?: React.ReactNode }) {
  return (
    <PillTag tone="neutral" data-slot="cfg-em-breve">
      {children}
    </PillTag>
  )
}

/** Rascunho de uma seção: só guarda o que a pessoa mexeu; o resto vem do servidor, então nunca fica velho. */
export function useRascunho<T extends object>(servidor: T) {
  const [edicoes, setEdicoes] = React.useState<Partial<T>>({})
  const rascunho = { ...servidor, ...edicoes } as T
  const chaves = Object.keys(edicoes) as Array<keyof T>
  const alteradas = chaves.filter((k) => JSON.stringify(edicoes[k]) !== JSON.stringify(servidor[k]))
  return {
    rascunho,
    alteradas,
    sujo: alteradas.length > 0,
    editar: (parcial: Partial<T>) => setEdicoes((atual) => ({ ...atual, ...parcial })),
    descartar: () => setEdicoes({}),
    /** Dados a enviar (só os campos alterados) e os valores anteriores desses mesmos campos (para o Desfazer). */
    paraEnviar: () => {
      const dados: Record<string, unknown> = {}
      const anterior: Record<string, unknown> = {}
      for (const k of alteradas) {
        dados[k as string] = edicoes[k]
        anterior[k as string] = servidor[k]
      }
      return { dados, anterior }
    },
  }
}
