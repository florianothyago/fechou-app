'use client'

import { CheckIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

/** Pílulas marcáveis com os serviços que a profissional faz (passo Equipe do onboarding). */
export function ServicosDaProfissional({
  nome,
  servicos,
  marcados,
  onChange,
}: {
  nome: string
  servicos: { id: string; nome: string }[]
  marcados: string[]
  onChange: (ids: string[]) => void
}) {
  if (servicos.length === 0) return null
  return (
    <fieldset className="w-full">
      <legend className="mb-1.5 text-meta text-ink-3">
        <span className="sr-only">Serviços de {nome}: </span>Faz quais serviços
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {servicos.map((s) => {
          const marcado = marcados.includes(s.id)
          return (
            <label
              key={s.id}
              className={cn(
                'relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-body-sm ring-1 ring-inset transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-purple',
                marcado ? 'bg-purple-50 font-medium text-purple-ink ring-purple/40' : 'bg-white text-ink-2 ring-ink/12 hover:bg-tile-2',
              )}
            >
              <input
                type="checkbox"
                className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-full opacity-0"
                aria-label={`${s.nome} para ${nome}`}
                checked={marcado}
                onChange={(e) => onChange(e.target.checked ? [...marcados, s.id] : marcados.filter((id) => id !== s.id))}
              />
              {marcado ? <CheckIcon className="size-3.5" aria-hidden="true" /> : null}
              {s.nome}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
