'use client'

import * as React from 'react'
import { BanknoteIcon, LockIcon } from 'lucide-react'

import { Money, ReadStateView, Segmented, Tile, formatBRL } from '@/components/v3'
import { AvisoComputador } from '@/components/v3/aviso-computador'
import { FORMAS, FORMA_ROTULO, esperadoDe, recebidoDoDia, type FinanceiroDia } from '../api/caixa-contract'
import { CirculoIcone, IconeForma, horaNoFuso } from '../components/pecas'
import type { PeriodoParceria } from '../api/parcerias'
import { useParcerias } from '../hooks/use-parcerias'
import { DivisaoParceria } from './divisao-parceria'
import { useCaixaDoDia } from '../hooks/use-caixa'

const PERIODOS = [
  { id: 'dia', label: 'Hoje' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mês' },
] as const

const ROTULO_RECEBIDO: Record<PeriodoParceria, string> = { dia: 'Recebido hoje', semana: 'Recebido na semana', mes: 'Recebido no mês' }

/** Semana e mês: só o total do período, vindo de `/api/financeiro/parcerias`. */
function RecebidoDoPeriodo({ salaoId, periodo, data }: { salaoId: string; periodo: PeriodoParceria; data: string | null }) {
  const { estado } = useParcerias(salaoId, periodo, data)
  return (
    <ReadStateView state={estado} rows={1}>
      {(p) => (
        <div
          className="relative overflow-hidden rounded-tile p-5 text-white shadow-lift"
          style={{
            background:
              'radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,.34), transparent 55%), linear-gradient(150deg, #8C73D6 0%, #A68BE0 46%, #EC9097 100%)',
          }}
        >
          <span className="text-body-sm font-medium opacity-95">{ROTULO_RECEBIDO[periodo]}</span>
          <div className="mt-3 text-hero leading-none font-bold tracking-tight">
            <Money value={p.faturamento} />
          </div>
        </div>
      )}
    </ReadStateView>
  )
}

function ConteudoCelular({ dia, timeZone }: { dia: FinanceiroDia; timeZone: string | null }) {
  const recebido = recebidoDoDia(dia)
  return (
    <div className="space-y-3">
      <div
        className="relative overflow-hidden rounded-tile p-5 text-white shadow-lift"
        style={{
          background:
            'radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,.34), transparent 55%), linear-gradient(150deg, #8C73D6 0%, #A68BE0 46%, #EC9097 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-body-sm font-medium opacity-95">Recebido hoje</span>
        </div>
        <div className="mt-3 text-hero leading-none font-bold tracking-tight">
          <Money value={recebido.valor} />
        </div>
        <div className="mt-3 text-body-sm text-white/90">
          {recebido.quantidade} {recebido.quantidade === 1 ? 'comanda' : 'comandas'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Tile className="flex min-h-[132px] flex-col">
          <CirculoIcone>
            <BanknoteIcon aria-hidden="true" />
          </CirculoIcone>
          <div className="mt-auto pt-2 text-[26px] leading-none font-bold text-ink">
            <Money value={esperadoDe(dia, 'dinheiro')} />
          </div>
          <div className="mt-1 text-body-sm text-ink-2">Dinheiro esperado na gaveta</div>
        </Tile>
        <Tile className="flex min-h-[132px] flex-col">
          <CirculoIcone>
            <LockIcon aria-hidden="true" />
          </CirculoIcone>
          <div className="mt-auto pt-2 text-title font-semibold text-ink">
            {dia.fechado ? 'Caixa fechado' : 'Caixa aberto'}
          </div>
          <div className="mt-1 text-body-sm text-ink-2">
            {dia.fechado && dia.fechamento
              ? `às ${horaNoFuso(dia.fechamento.fechadoEm, timeZone)} por ${dia.fechamento.fechadoPor.nome}`
              : dia.comandasAbertas.length
                ? `${dia.comandasAbertas.length} sem fechamento`
                : 'fecha no fim do dia'}
          </div>
        </Tile>
      </div>

      <Tile>
        <div className="mb-1 text-body-sm font-medium text-ink-2">Por forma de pagamento</div>
        <ul className="divide-y divide-ink/8">
          {FORMAS.map((forma) => {
            const entrada = dia.entradas.find((e) => e.forma === forma)
            return (
              <li key={forma} className="flex items-center gap-2.5 py-2.5 [&_svg]:size-[15px] [&_svg]:text-ink-2">
                <IconeForma forma={forma} />
                <span className="flex-1 text-body-lg text-ink">{FORMA_ROTULO[forma]}</span>
                <b className="text-body-lg font-semibold text-ink tabular-nums">{formatBRL(entrada?.valor ?? 0)}</b>
              </li>
            )
          })}
        </ul>
      </Tile>

      {!dia.fechado ? (
        <AvisoComputador titulo="O caixa fecha no computador">
          Conferência por forma e fechamento ficam na tela grande.
        </AvisoComputador>
      ) : null}
    </div>
  )
}

/** Financeiro no celular da gestora (lab `gm-06`): visão geral do dia, repasses, caixa e divisão. */
export function FinanceiroCelular({
  salaoId,
  salaoNome,
  data,
  timeZone,
}: {
  salaoId: string
  salaoNome: string
  data: string | null
  timeZone: string | null
}) {
  const [periodo, setPeriodo] = React.useState<PeriodoParceria>('dia')
  const { consulta, estado } = useCaixaDoDia(salaoId, data)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'

  return (
    <main data-slot="financeiro-celular" className="mx-auto flex w-full max-w-md flex-col px-4 pt-1 pb-28">
      <header className="mb-4">
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Financeiro</h1>
        <p className="text-body text-ink-3">{salaoNome}</p>
      </header>

      <Segmented options={PERIODOS} value={periodo} onChange={setPeriodo} label="Período" className="mb-3" />

      {periodo !== 'dia' ? (
        <div className="space-y-3">
          <RecebidoDoPeriodo salaoId={salaoId} periodo={periodo} data={data} />
          <DivisaoParceria salaoId={salaoId} periodo={periodo} data={data} />
        </div>
      ) : (
        <>
      <ReadStateView<FinanceiroDia>
        state={estado}
        rows={4}
        onRetry={legado ? undefined : () => void consulta.refetch()}
        errorTitle={legado ? 'Caixa fechado no sistema anterior' : 'Não foi possível carregar o caixa'}
        errorDescription={
          legado ? 'Este dia foi fechado antes da conferência por forma.' : 'Nada foi apagado. Confira a internet e tente de novo.'
        }
      >
        {(dia) => <ConteudoCelular dia={dia} timeZone={timeZone} />}
      </ReadStateView>
          <div className="mt-3">
            <DivisaoParceria salaoId={salaoId} periodo="dia" data={data} />
          </div>
        </>
      )}
    </main>
  )
}
