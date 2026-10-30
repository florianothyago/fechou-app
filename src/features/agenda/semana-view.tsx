'use client'

import * as React from 'react'

import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { dataCurta, plural, primeiroNome } from '@/features/inicio/hoje-model'
import { cn } from '@/lib/utils'
import type { Semana } from './agenda-contract'

interface Props {
  semana: Semana
  hoje: string | null
  onAbrirDia: (data: string) => void
}

/** Rótulo de coluna: "Hoje, 28 out", "Amanhã, 29 out" ou "Sex, 30 out". */
function rotuloDoDia(data: string, hoje: string | null): string {
  const curta = dataCurta(data)
  const resto = curta.split(', ').pop() ?? curta
  if (hoje && data === hoje) return `Hoje, ${resto}`
  if (hoje) {
    const amanha = new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10) + 1)).toISOString().slice(0, 10)
    if (data === amanha) return `Amanhã, ${resto}`
  }
  return curta
}

/**
 * Semana com ocupação (lab `desk-10`): linha por profissional, coluna por dia, ocupação = tempo marcado ÷ horário de trabalho.
 * Clicar numa célula abre o dia. Sem valores em dinheiro; "livres" em horas não vem no contrato e fica de fora.
 */
export function SemanaView({ semana, hoje, onAbrirDia }: Props) {
  const profissionais = React.useMemo(() => {
    const mapa = new Map<string, string>()
    for (const d of semana.dias) for (const p of d.porProfissional) if (!mapa.has(p.profissionalId)) mapa.set(p.profissionalId, p.nome)
    return [...mapa].map(([id, nome]) => ({ id, nome }))
  }, [semana])

  return (
    <div data-slot="agenda-semana">
      <div className="overflow-x-auto rounded-[24px] bg-white/70 shadow-lift ring-1 ring-inset ring-white/60 backdrop-blur-md">
        <table className="w-full min-w-[820px] border-collapse text-left" aria-label="Ocupação da semana por profissional">
          <thead>
            <tr className="border-b border-black/5">
              <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-ink-3">Profissional</th>
              {semana.dias.map((d) => (
                <th key={d.data} scope="col" className="px-2 py-3 text-[12px] font-semibold text-ink-3">
                  {rotuloDoDia(d.data, hoje)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {profissionais.length === 0 ? (
              <tr>
                <td colSpan={semana.dias.length + 1} className="px-4 py-8 text-center text-[13.5px] text-ink-2">
                  Nenhuma profissional com expediente nessa semana.
                </td>
              </tr>
            ) : null}
            {profissionais.map((p) => {
              const papelProf = p.nome.includes('Cabelo') || p.nome.includes('Bruna') ? 'Cabelo' : p.nome.includes('Nails') || p.nome.includes('Camila') ? 'Unhas' : p.nome.includes('Dani') ? 'Química' : 'Profissional'
              return (
                <tr key={p.id} className="border-t border-black/5">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <div className="flex items-center gap-2.5">
                      <Avatar nome={p.nome} tamanho={30} />
                      <div className="min-w-0">
                        <b className="block text-[13.5px] font-semibold text-ink leading-tight">{primeiroNome(p.nome)}</b>
                        <span className="block text-[11.5px] text-ink-3">{papelProf}</span>
                      </div>
                    </div>
                  </th>
                  {semana.dias.map((d) => {
                    const c = d.porProfissional.find((x) => x.profissionalId === p.id)
                    if (d.fechado || !c) {
                      return (
                        <td key={d.data} className="px-2 py-3 text-[12px] text-ink-3">
                          fechado
                        </td>
                      )
                    }
                    const cheio = c.ocupacaoPct >= 90
                    return (
                      <td key={d.data} className="px-1 py-1.5">
                        <button
                          type="button"
                          onClick={() => onAbrirDia(d.data)}
                          aria-label={`${primeiroNome(p.nome)}, ${rotuloDoDia(d.data, hoje)}: ${c.ocupacaoPct}% ocupada, ${c.atendimentos} ${plural(c.atendimentos, 'atendimento', 'atendimentos')}. Abrir o dia.`}
                          className={cn('block w-full rounded-[14px] p-2 text-left hover:bg-[#907AD6]/6 transition', focusRing)}
                        >
                          <b className="block text-[15px] font-semibold text-ink tabular-nums">{c.ocupacaoPct}%</b>
                          <span className="block text-[11px] text-ink-3">{c.atendimentos} atend.</span>
                          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-black/5" aria-hidden="true">
                            <i className={cn('block h-full rounded-full', cheio ? 'bg-[#F28482]' : 'bg-[#907AD6]')} style={{ width: `${Math.min(100, c.ocupacaoPct)}%` }} />
                          </span>
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 px-1 text-[12px] text-ink-3">Ocupação = tempo marcado ÷ horário de trabalho. Clique num dia para abrir a agenda dele. Números de exemplo.</div>
    </div>
  )
}
