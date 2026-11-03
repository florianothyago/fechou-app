'use client'

import * as React from 'react'

import { ReadStateView, Segmented } from '@/components/v3'
import { useHoje } from '@/features/inicio/use-hoje'
import { dataExtensa } from '@/features/inicio/hoje-model'
import type { Hoje } from '@/features/inicio/hoje-contract'
import { useAtualizadoHa } from '@/features/shared/live'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { AbaDespesas } from './despesas/aba-despesas'
import { FinanceiroCelular } from './dia/financeiro-celular'
import { FinanceiroDiaAba } from './dia/financeiro-dia'
import { AbaMes } from './mes/aba-mes'
import { AbaRepasses } from './repasses/aba-repasses'
import { AbaVisaoGeral } from './visao-geral/aba-visao-geral'

export type Aba = 'painel' | 'dia' | 'repasses' | 'despesas' | 'mes'

const ABAS = [
  { id: 'painel', label: 'Visão geral' },
  { id: 'dia', label: 'Dia' },
  { id: 'repasses', label: 'Repasses' },
  { id: 'despesas', label: 'Despesas' },
  { id: 'mes', label: 'Mês' },
] as const

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1)

/**
 * Financeiro no computador (UI-06 § v3, lab `desk-21` … `desk-32`). Dia, Repasses, Despesas e Mês já são v3;
 * a Visão geral segue com a tela anterior até M5.UI-VISAO-GERAL.
 */
function FinanceiroComputador({ me, hoje, abaInicial }: { me: ShellMe; hoje: Hoje; abaInicial?: Aba }) {
  const [aba, setAba] = React.useState<Aba>(abaInicial ?? 'dia')
  const atualizado = useAtualizadoHa()
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  return (
    <main data-slot="financeiro" className="px-5 pt-4 pb-10">
      <div className="sticky top-0 z-20 -mx-5 px-5 py-2.5 backdrop-blur-xl bg-[#FAF9F6]/80 flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12.5px] whitespace-nowrap text-ink-3">
            Dinheiro do salão
            {atualizado ? (
              <>
                {' · '}
                <span className="size-[7px] rounded-full bg-green shadow-[0_0_0_3px_rgba(46,158,106,.16)]" aria-hidden="true" />
                {atualizado}
              </>
            ) : null}
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Financeiro</h1>
        </div>
        <Segmented options={ABAS} value={aba} onChange={setAba} label="Financeiro" className="w-[560px] max-w-full" />
      </div>
      <div className="mt-4">
        {aba === 'dia' ? (
          <FinanceiroDiaAba
            salaoId={me.salonId}
            data={hoje.data}
            timeZone={hoje.timeZone}
            dataExtensa={minuscula(dataExtensa(hoje.data))}
            scope={scope}
          />
        ) : aba === 'repasses' ? (
          <AbaRepasses salaoId={me.salonId} timeZone={hoje.timeZone} scope={scope} />
        ) : aba === 'despesas' ? (
          <AbaDespesas salaoId={me.salonId} hoje={hoje.data} scope={scope} />
        ) : aba === 'mes' ? (
          <AbaMes salaoId={me.salonId} hoje={hoje.data} />
        ) : (
          <AbaVisaoGeral
            salaoId={me.salonId}
            hoje={hoje.data}
            onNavegar={(destino) => {
              if (destino === 'despesas' || destino === 'repasses' || destino === 'mes' || destino === 'dia') {
                setAba(destino)
              }
            }}
          />
        )}
      </div>
    </main>
  )
}

/** O dia do salão vem de `/api/agenda/hoje` (fuso do salão), nunca do relógio do navegador. */
function FinanceiroDoSalao({ me, abaInicial }: { me: ShellMe; abaInicial?: Aba }) {
  const computador = useIsDesktop()
  const { consulta, estado } = useHoje(me.salonId)
  return (
    <ReadStateView<Hoje>
      state={estado}
      rows={5}
      onRetry={() => void consulta.refetch()}
      errorTitle="Não foi possível carregar o dia do salão"
      className="m-5"
    >
      {(hoje) =>
        computador ? (
          <FinanceiroComputador me={me} hoje={hoje} abaInicial={abaInicial} />
        ) : (
          <FinanceiroCelular salaoId={me.salonId} salaoNome={me.salaoNome} data={hoje.data} timeZone={hoje.timeZone} />
        )
      }
    </ReadStateView>
  )
}

export function FinanceiroPage({ abaInicial }: { abaInicial?: Aba }) {
  const { data: me } = useShellMe()
  return me ? <FinanceiroDoSalao me={me} abaInicial={abaInicial} /> : null
}
