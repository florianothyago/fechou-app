'use client'

import * as React from 'react'
import {
  ChartColumnIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HomeIcon,
  ReceiptTextIcon,
  SendIcon,
  WalletIcon,
} from 'lucide-react'

import { CapsuleBarChart, KpiTile, PillTag, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { Avatar } from '@/components/v3/avatar'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import { urlCsvDoMes, type FinanceiroMes } from '../api/mes'
import { useMes } from '../hooks/use-mes'

/**
 * Financeiro › Mês (UI-06 § v3, M5.UI-REPASSES-DESPESAS; lab `desk-32`). Contrato `FinanceiroMes`
 * (`GET /api/financeiro/mes?mes=YYYY-MM[&formato=csv]`), por data civil do atendimento e competência das despesas.
 */

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const rotuloDoMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`

/** `2026-10` ± n meses. */
export function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

function BarrasDoMes({ porDia, hoje }: { porDia: FinanceiroMes['porDia']; hoje: string }) {
  return (
    <div>
      <CapsuleBarChart
        mode="single"
        compact
        ariaLabel="Faturamento diário em cápsulas"
        items={porDia.map((d) => {
          const n = Number(d.data.slice(8, 10))
          const ehHoje = d.data === hoje
          return {
            id: d.data,
            label: String(n),
            hideLabel: !(n % 5 === 1 || ehHoje),
            primaryValue: Math.max(0, d.faturamento),
            active: ehHoje,
            tooltip: `${n} ${MESES_CURTOS[Number(d.data.slice(5, 7)) - 1]} · ${formatBRL(d.faturamento)}`,
          }
        })}
      />
      <table className="sr-only">
        <caption>Faturamento por dia</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">Faturamento</th>
          </tr>
        </thead>
        <tbody>
          {porDia.map((d) => (
            <tr key={d.data}>
              <td>{d.data.slice(8, 10)}</td>
              <td>{formatBRL(d.faturamento)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Resultado({ m }: { m: FinanceiroMes }) {
  const linhas: Array<[string, number, 'b' | 't' | null]> = [
    ['Faturamento bruto', m.faturamento, 'b'],
    ['Parte das profissionais e fornecedoras', -m.comissoes, null],
    ['Ficou com o salão', m.ficouComSalao, 'b'],
    ['Aluguel de sublocadas', m.aluguelSublocadas, null],
    ['Despesas fixas · aluguel, luz, internet, contador', -m.despesas.fixa, null],
    ['Despesas variáveis · produtos, café, limpeza', -m.despesas.variavel, null],
    ['Lucro do salão', m.resultado, 't'],
  ]
  return (
    <Tile variant="solid" className="py-3.5">
      <div className="mb-1.5 text-body-sm text-ink-2">Resultado do mês</div>
      <dl>
        {linhas.map(([rotulo, valor, peso]) => (
          <div
            key={rotulo}
            className={cn(
              'flex items-start justify-between gap-3 border-t border-hair py-2.5 text-body first-of-type:border-t-0',
              peso === 't' && 'mt-1 border-t-2 border-ink pt-3.5 text-title-sm',
            )}
          >
            <dt className={cn('text-ink-2', peso && 'font-semibold text-ink')}>{rotulo}</dt>
            <dd className="shrink-0 font-semibold text-ink tabular-nums">
              {valor < 0 ? '− ' : ''}
              {formatBRL(Math.abs(valor))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-meta text-ink-3">Gorjetas ({formatBRL(m.gorjetas)}) são 100% das profissionais e não entram no faturamento.</p>
    </Tile>
  )
}

function TabelaPorProfissional({ itens }: { itens: NonNullable<FinanceiroMes['porProfissional']> }) {
  if (!itens.length) return null
  return (
    <Tile variant="solid" className="py-3.5">
      <div className="mb-3.5 text-body-sm font-medium text-ink-2">Por profissional</div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-body-sm">
          <thead>
            <tr className="border-b border-hair text-caption font-semibold text-ink-3">
              <th scope="col" className="pb-2 font-medium">Profissional</th>
              <th scope="col" className="pb-2 text-right font-medium">Atendimentos</th>
              <th scope="col" className="pb-2 text-right font-medium">Faturamento</th>
              <th scope="col" className="pb-2 text-right font-medium">Ticket médio</th>
              <th scope="col" className="pb-2 text-right font-medium">Parte dela</th>
              <th scope="col" className="pb-2 text-right font-medium">Ficou com o salão</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hair">
            {itens.map((p) => {
              const ficouSalao = p.ficouComSalao ?? Math.round((p.faturou - p.parteDela) * 100) / 100
              const sublocada = p.tipoVinculo === 'sublocada'
              return (
                <tr key={p.profissional.id} className="hover:bg-ink/2">
                  <td className="py-2.5 font-semibold text-ink">
                    <div className="flex items-center gap-2">
                      <Avatar nome={p.profissional.nome} tamanho={26} />
                      <span>{p.profissional.nome}</span>
                      {sublocada ? <PillTag tone="neutral">Sublocada</PillTag> : null}
                    </div>
                  </td>
                  <td className="py-2.5 text-right text-ink-2 tabular-nums">{p.atendimentos}</td>
                  <td className="py-2.5 text-right font-medium text-ink tabular-nums">{formatBRL(p.faturou)}</td>
                  <td className="py-2.5 text-right text-ink-2 tabular-nums">{formatBRL(p.ticketMedio)}</td>
                  <td className="py-2.5 text-right font-semibold text-purple-ink tabular-nums">{formatBRL(p.parteDela)}</td>
                  <td className="py-2.5 text-right font-semibold text-ink tabular-nums">
                    {formatBRL(ficouSalao)}
                    {sublocada ? <span className="block text-micro font-normal text-ink-3">aluguel</span> : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Tile>
  )
}

/** Aba Mês (lab `desk-32`): navegação por mês, indicadores, barras por dia, resultado e planilha para o contador. */
export function AbaMes({ salaoId, hoje }: { salaoId: string; hoje: string }) {
  const atual = hoje.slice(0, 7)
  const [mes, setMes] = React.useState(atual)
  const { consulta, estado } = useMes(salaoId, mes)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'
  const cbtn = cn('grid size-10 place-items-center rounded-full bg-tile shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-40 [&_svg]:size-4', focusRing)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={cbtn} aria-label="Mês anterior" onClick={() => setMes((m) => somarMes(m, -1))}>
            <ChevronLeftIcon aria-hidden="true" />
          </button>
          <b className="min-w-32 text-center text-title-sm font-semibold text-ink" aria-live="polite">
            {rotuloDoMes(mes)}
          </b>
          <button type="button" className={cbtn} aria-label="Próximo mês" disabled={mes >= atual} onClick={() => setMes((m) => somarMes(m, 1))}>
            <ChevronRightIcon aria-hidden="true" />
          </button>
        </div>
        <span className="text-label text-ink-3">
          {mes === atual
            ? `até hoje, ${Number(hoje.slice(8, 10))} ${MESES_CURTOS[Number(hoje.slice(5, 7)) - 1]} · por data do atendimento`
            : 'mês fechado'}
        </span>
        <div className="flex-1" />
        <a
          href={urlCsvDoMes(mes)}
          download={`financeiro-${mes}.csv`}
          className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-body font-semibold text-ink [&_svg]:size-4', focusRing)}
        >
          <ReceiptTextIcon aria-hidden="true" />
          Baixar para o contador
        </a>
      </div>

      <ReadStateView<FinanceiroMes>
        state={estado}
        rows={5}
        onRetry={legado ? undefined : () => void consulta.refetch()}
        errorTitle={legado ? 'Há despesas antigas sem tipo neste mês' : 'Não foi possível carregar o mês'}
        errorDescription={
          legado ? 'Despesas lançadas antes da separação entre fixa e variável precisam de revisão antes do resultado.' : 'Nada foi apagado. Confira a internet e tente de novo.'
        }
      >
        {(m) => {
          const mesAberto = mes === hoje.slice(0, 7)
          const subtituloLucro =
            mesAberto && m.faltaParaCobrirDespesas && m.faltaParaCobrirDespesas > 0
              ? `Falta ${formatBRL(m.faltaParaCobrirDespesas)} p/ cobrir despesas`
              : m.margemPct !== undefined && (m.faturamento > 0 || m.resultado !== 0)
                ? `Margem líquida de ${m.margemPct.toString().replace('.', ',')}%`
                : undefined

          return (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <KpiTile
                  variant="accent"
                  icon={<ChartColumnIcon />}
                  label="Faturamento bruto"
                  moneyValue={m.faturamento}
                  delta={m.variacaoPct}
                  subtitle={m.atendimentos !== undefined ? `${m.atendimentos} atendimentos` : undefined}
                />
                <KpiTile
                  icon={<HomeIcon />}
                  label="Ficou com o salão"
                  moneyValue={m.ficouComSalao}
                  subtitle={m.aluguelSublocadas > 0 ? `+ ${formatBRL(m.aluguelSublocadas)} sublocação` : undefined}
                />
                <KpiTile
                  icon={<SendIcon />}
                  label={`Para profissionais${m.saldoPendente > 0 ? ` · ${formatBRL(m.saldoPendente)} ainda a pagar` : ''}`}
                  moneyValue={m.comissoes}
                />
                <KpiTile
                  icon={<WalletIcon />}
                  label={mes === atual ? 'Lucro do salão até agora' : 'Lucro do salão'}
                  moneyValue={m.resultado}
                  negative={m.resultado < 0}
                  subtitle={subtituloLucro}
                />
              </div>
              <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <Tile variant="solid" className="py-4">
                  <div className="mb-3.5 text-body-sm font-medium text-ink-2">Faturamento por dia</div>
                  <BarrasDoMes porDia={m.porDia} hoje={hoje} />
                </Tile>
                <Resultado m={m} />
              </div>
              {m.porProfissional && m.porProfissional.length > 0 ? <TabelaPorProfissional itens={m.porProfissional} /> : null}
            </div>
          )
        }}
      </ReadStateView>
    </div>
  )
}
