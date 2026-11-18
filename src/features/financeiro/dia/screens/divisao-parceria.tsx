'use client'

import { ReadStateView, Tile, formatBRL } from '@/components/v3'
import type { Parcerias, PeriodoParceria } from '../api/parcerias'
import { useParcerias } from '../hooks/use-parcerias'

const ROTULO_PERIODO: Record<PeriodoParceria, string> = { dia: 'de hoje', semana: 'da semana', mes: 'do mês' }

type Fatia = { chave: string; rotulo: string; valor: number; cor: string; destaque?: boolean }

function fatiasDe(p: Parcerias): Fatia[] {
  return [
    { chave: 'salao', rotulo: 'Salão', valor: p.salao, cor: '#907AD6', destaque: true },
    { chave: 'comissionadas', rotulo: 'Profissionais', valor: p.comissionadas, cor: '#C9C3EE' },
    { chave: 'sublocadas', rotulo: 'Sublocadas', valor: p.sublocadas, cor: '#E7D2C0' },
  ].filter((f) => f.valor > 0)
}

function Arco({ fatias, total }: { fatias: Fatia[]; total: number }) {
  const d = 'M 20 100 A 80 80 0 0 1 180 100'
  const destaque = fatias.find((f) => f.destaque)
  return (
    <svg width="260" height="146" viewBox="0 0 200 112" role="img" aria-label={`Divisão de ${formatBRL(total)}`}>
      {fatias.map((f, index) => {
        const len = (f.valor / total) * 100
        const inicio = fatias.slice(0, index).reduce((soma, anterior) => soma + (anterior.valor / total) * 100, 0)
        return (
          <path
            key={f.chave}
            d={d}
            pathLength={100}
            fill="none"
            stroke={f.cor}
            strokeWidth={18}
            strokeDasharray={`${Math.max(0.1, len - 1.2)} 200`}
            strokeDashoffset={-(inicio + 0.6)}
          />
        )
      })}
      <text x="100" y="86" textAnchor="middle" fontSize="9" fill="var(--ink-3)">
        Divisão de {formatBRL(total)}
      </text>
      {destaque ? (
        <text x="100" y="104" textAnchor="middle" fontSize="17" fontWeight="300" fill="var(--ink)">
          salão {formatBRL(destaque.valor)}
        </text>
      ) : null}
    </svg>
  )
}

export function DivisaoParceria({ salaoId, periodo, data }: { salaoId: string; periodo: PeriodoParceria; data: string | null }) {
  const { consulta, estado } = useParcerias(salaoId, periodo, data)
  return (
    <section aria-label="Divisão por parceria" className="mt-1">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-title-sm font-semibold tracking-[-0.01em] text-ink">Divisão {ROTULO_PERIODO[periodo]}</h2>
        <span className="text-meta text-ink-3">por parceria</span>
      </div>
      <ReadStateView<Parcerias>
        state={estado}
        rows={2}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar a divisão"
      >
        {(p) => {
          const fatias = fatiasDe(p)
          if (p.faturamento <= 0 || fatias.length === 0) {
            return (
              <Tile>
                <p className="py-3 text-center text-body-sm text-ink-3">Nada recebido {ROTULO_PERIODO[periodo]} ainda.</p>
              </Tile>
            )
          }
          return (
            <Tile className="flex flex-col items-center">
              <Arco fatias={fatias} total={p.faturamento} />
              <ul className="w-full space-y-1.5">
                {fatias.map((f) => (
                  <li key={f.chave} className="flex items-center gap-2 text-body-sm text-ink-2">
                    <i className="size-2.5 rounded-full" style={{ background: f.cor }} aria-hidden="true" />
                    <span className={f.destaque ? 'flex-1 font-semibold text-ink' : 'flex-1'}>{f.rotulo}</span>
                    <b className="font-semibold text-ink tabular-nums">{formatBRL(f.valor)}</b>
                  </li>
                ))}
              </ul>
            </Tile>
          )
        }}
      </ReadStateView>
    </section>
  )
}
