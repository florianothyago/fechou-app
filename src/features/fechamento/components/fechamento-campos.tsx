import { useId } from 'react'
import { CheckIcon, CircleHelpIcon, XIcon } from 'lucide-react'
import { formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
// Peças de apresentação do fechamento, saídas de `screens/fluxo-fechamento.tsx` (UI-FUND-04 D1, só movimento).

export function SectionTitle({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="mx-0.5 mt-5 mb-2.5 flex items-baseline justify-between gap-3 first:mt-1">
      <h3 className="text-title font-medium tracking-[-0.015em] text-ink">{title}</h3>
      {action ?? (hint ? <span className="text-meta text-ink-3">{hint}</span> : null)}
    </div>
  )
}

export function ItemRow({ icon, name, kind }: { icon: React.ReactNode; name: string; kind: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 [&+&]:border-t [&+&]:border-hair">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/6 text-ink-2">{icon}</span>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-button font-semibold text-ink">{name}</b>
        <span className="text-label text-ink-2">{kind}</span>
      </div>
    </div>
  )
}

export function Banner({ tone, title, children }: { tone: 'warn' | 'error'; title: string; children: React.ReactNode }) {
  return (
    <div role="alert" className="mb-3 flex gap-3 rounded-[22px] bg-tile p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tone === 'warn' ? 'bg-amber-50 text-amber-ink' : 'bg-red-50 text-red-ink')}>
        {tone === 'warn' ? <CircleHelpIcon className="size-[18px]" aria-hidden="true" /> : <XIcon className="size-[18px]" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1 text-label text-ink-2">
        <b className="block text-body-lg font-semibold text-ink">{title}</b>
        {children}
      </div>
    </div>
  )
}

export function Step({ state, title, detail, tag, last = false }: {
  state: 'done' | 'current' | 'todo' | 'unsure'
  title: string
  detail: string
  tag?: string
  last?: boolean
}) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last ? (
        <span aria-hidden="true" className={cn('absolute top-7 bottom-0 left-[13px] w-0.5', state === 'done' ? 'bg-purple' : 'bg-ink/10', state === 'unsure' && 'border-l-2 border-dashed border-amber bg-transparent')} />
      ) : null}
      <span
        aria-hidden="true"
        className={cn(
          'relative z-10 grid size-7 shrink-0 place-items-center rounded-full',
          state === 'done' && 'bg-purple text-white',
          state === 'current' && 'border-2 border-coral bg-tile after:size-2 after:rounded-full after:bg-coral',
          state === 'todo' && 'border-2 border-ink/14 bg-tile',
          state === 'unsure' && 'border-2 border-dashed border-amber bg-tile',
        )}
      >
        {state === 'done' ? <CheckIcon className="size-3.5" strokeWidth={2.6} /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-button font-semibold text-ink">{title}</b>
        <span className="text-label text-ink-2">{detail}</span>
      </div>
      {tag ? (
        <span
          className={cn(
            'h-fit shrink-0 rounded-full px-2.5 py-0.5 text-meta font-semibold inline-flex items-center gap-1',
            tag === 'Hoje'
              ? 'bg-[#FDF0ED] text-[#D4533C]'
              : tag === 'Fechado'
                ? 'bg-[#EBF7EE] text-[#1B7F37]'
                : state === 'unsure'
                  ? 'bg-amber-50 text-amber-ink'
                  : 'bg-green-50 text-green-ink',
          )}
        >
          {tag === 'Fechado' ? <CheckIcon className="size-3 stroke-[2.4]" aria-hidden="true" /> : null}
          {tag}
        </span>
      ) : null}
    </li>
  )
}

export function ResultValue({ label, value }: { label: string; value: number | null }) {
  return <div><dt className="text-ink-2">{label}</dt><dd className="font-semibold text-ink tabular-nums">{value === null ? '—' : formatBRL(value)}</dd></div>
}

export function MoneyField({ label, value, onChange, disabled = false, hint, className }: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  hint?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-body-sm font-semibold text-ink">{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        disabled={disabled}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={event => onChange(event.target.value)}
        className={cn('min-h-11 w-full rounded-[14px] bg-tile px-3.5 text-body-lg text-ink ring-1 ring-inset ring-ink/10 disabled:opacity-60', focusRing)}
      />
      {hint ? <span id={`${id}-hint`} className="text-meta text-ink-2">{hint}</span> : null}
    </div>
  )
}

export function SelectField({ label, value, options, onChange, disabled = false, placeholder = true }: {
  label: string
  value: string
  options: { id: string; nome: string }[]
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: boolean
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-body-sm font-semibold text-ink">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={event => onChange(event.target.value)}
        className={cn('min-h-11 w-full rounded-[14px] bg-tile px-3 text-body-lg text-ink ring-1 ring-inset ring-ink/10 disabled:opacity-60', focusRing)}
      >
        {placeholder ? <option value="">Selecione</option> : null}
        {options.map(option => <option value={option.id} key={option.id}>{option.nome}</option>)}
      </select>
    </label>
  )
}

export function FalhaDosAdicionais({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mb-2 flex flex-wrap items-center justify-between gap-2 text-body-sm text-red-ink">
      <p>Não foi possível carregar os adicionais.</p>
      <button type="button" onClick={onRetry} className={cn('min-h-11 rounded-full bg-tile-2 px-4 font-semibold text-ink', focusRing)}>Tentar de novo</button>
    </div>
  )
}
