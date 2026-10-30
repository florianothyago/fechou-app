'use client'

import * as React from 'react'
import { BanknoteIcon, LockIcon } from 'lucide-react'

import { Money, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { AvisoComputador } from '@/features/gestora-mobile/aviso-computador'
import { FORMAS, FORMA_ROTULO, esperadoDe, recebidoDoDia, type FinanceiroDia } from './caixa-contract'
import { CirculoIcone, IconeForma, horaNoFuso } from './pecas'
import { useCaixaDoDia } from './use-caixa'

function Conteudo({ dia, timeZone }: { dia: FinanceiroDia; timeZone: string | null }) {
  const recebido = recebidoDoDia(dia)
  return (
    <div className="space-y-3">
      <div className="glass-accent rounded-tile p-4 text-white">
        <div className="text-[14px] text-white/90">Recebido hoje</div>
        <div className="mt-3 text-[46px] leading-none">
          <Money value={recebido.valor} />
        </div>
        <div className="mt-3 text-[13px] text-white/90">
          {recebido.quantidade} {recebido.quantidade === 1 ? 'comanda' : 'comandas'}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Tile className="flex min-h-[132px] flex-col">
          <CirculoIcone>
            <BanknoteIcon aria-hidden="true" />
          </CirculoIcone>
          <div className="mt-auto pt-2 text-[26px] leading-none text-ink">
            <Money value={esperadoDe(dia, 'dinheiro')} />
          </div>
          <div className="mt-1 text-[13px] text-ink-2">Dinheiro esperado na gaveta</div>
        </Tile>
        <Tile className="flex min-h-[132px] flex-col">
          <CirculoIcone>
            <LockIcon aria-hidden="true" />
          </CirculoIcone>
          <div className="mt-auto pt-2 text-[17px] font-semibold text-ink">{dia.fechado ? 'Caixa fechado' : 'Caixa aberto'}</div>
          <div className="mt-1 text-[13px] text-ink-2">
            {dia.fechado && dia.fechamento
              ? `às ${horaNoFuso(dia.fechamento.fechadoEm, timeZone)} por ${dia.fechamento.fechadoPor.nome}`
              : dia.comandasAbertas.length
                ? `${dia.comandasAbertas.length} sem fechamento`
                : 'fecha no fim do dia'}
          </div>
        </Tile>
      </div>

      <Tile>
        <div className="mb-1 text-[13px] text-ink-2">Por forma de pagamento</div>
        <ul className="divide-y divide-ink/8">
          {FORMAS.map((forma) => {
            const entrada = dia.entradas.find((e) => e.forma === forma)
            return (
              <li key={forma} className="flex items-center gap-2.5 py-2.5 [&_svg]:size-[15px] [&_svg]:text-ink-2">
                <IconeForma forma={forma} />
                <span className="flex-1 text-[14px] text-ink">{FORMA_ROTULO[forma]}</span>
                <b className="text-[14px] font-semibold text-ink tabular-nums">{formatBRL(entrada?.valor ?? 0)}</b>
              </li>
            )
          })}
        </ul>
      </Tile>

      {!dia.fechado ? (
        <AvisoComputador titulo="O caixa fecha no computador">Conferência por forma e fechamento ficam na tela grande.</AvisoComputador>
      ) : null}
    </div>
  )
}

/** Financeiro no celular da gestora (lab `gm-06`): só consulta o dia; o caixa fecha no computador. */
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
  const { consulta, estado } = useCaixaDoDia(salaoId, data)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'
  return (
    <main data-slot="financeiro-celular" className="px-4 pt-4 pb-28">
      <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-ink">Financeiro</h1>
      <div className="mb-4 text-[13px] text-ink-3">{salaoNome}</div>
      <ReadStateView<FinanceiroDia>
        state={estado}
        rows={4}
        onRetry={legado ? undefined : () => void consulta.refetch()}
        errorTitle={legado ? 'Caixa fechado no sistema anterior' : 'Não foi possível carregar o caixa'}
        errorDescription={
          legado ? 'Este dia foi fechado antes da conferência por forma.' : 'Nada foi apagado. Confira a internet e tente de novo.'
        }
      >
        {(dia) => <Conteudo dia={dia} timeZone={timeZone} />}
      </ReadStateView>
    </main>
  )
}
