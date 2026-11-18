import * as React from 'react'

import { nivelRampa, type gradeOcupacao } from '../model/visao-geral'
import { Vazio } from './cartoes'

/** Mapa dia × hora só com o que a API trouxe (C16, C17, C18). */
export function MapaOcupacao({ grade }: { grade: ReturnType<typeof gradeOcupacao> }) {
  if (!grade.dias.length || !grade.horas.length) return <Vazio>Sem horários de funcionamento no período</Vazio>
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-micro" aria-label="Ocupação da agenda por dia e hora">
        <thead>
          <tr>
            <th scope="col" className="sr-only">Dia</th>
            {grade.horas.map(h => (
              <th key={h} scope="col" className="font-medium text-ink-2">{h}h</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grade.dias.map(d => (
            <tr key={d.dia}>
              <th scope="row" className="pr-1 text-left font-medium text-ink-2">{d.nome}</th>
              {grade.horas.map(h => {
                const v = grade.valor(d.dia, h)
                const titulo = v === null ? `${d.nome} ${h}h: fechado` : `${d.nome} ${h}h: ${v}% ocupado`
                return (
                  <td
                    key={h}
                    title={titulo}
                    aria-label={titulo}
                    className="h-6 min-w-6 rounded-md"
                    style={{ background: v === null ? 'transparent' : `var(--chart-seq-${nivelRampa(v, grade.maximo)})` }}
                  />
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
