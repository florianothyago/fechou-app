'use client'

import * as React from 'react'
import { CalendarIcon, HomeIcon, LineChartIcon, ReceiptTextIcon, UsersIcon, WalletIcon } from 'lucide-react'

import {
  AreaTrajectoryChart,
  CapsuleBarChart,
  KpiTile,
  OccupancyHeatmap,
  ReadStateView,
  RevenueSplitArc,
  Segmented,
  Tile,
} from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import type { VisaoGeral } from '../api/visao-geral'
import {
  BlocoClientesAnalitico,
  BlocoDespesasCategoria,
  BlocoProfissionaisGrade,
  BlocoServicosRanking,
  SecaoSeparador,
  TabelaSerie,
  Vazio,
} from '../components/cartoes'
import { useVisaoGeral } from '../hooks/use-visao-geral'
import {
  gradeOcupacao,
  money,
  moneyInteiro,
  prepararSerieAnterior,
  resumoPrevisao,
  rotuloPeriodo,
  serieDiaria,
  serieMensal,
  tipoDoPeriodo,
  type Periodo,
} from '../model/visao-geral'

export function AbaVisaoGeral({
  salaoId,
  hoje,
  onNavegar,
}: {
  salaoId: string
  hoje: string
  onNavegar?: (destino: string) => void
}) {
  const [periodo, setPeriodo] = React.useState<Periodo>('mes')
  const [modoTabela, setModoTabela] = React.useState(false)
  const consulta = useVisaoGeral(salaoId, periodo, hoje)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          options={[{ id: 'mes', label: 'Mês' }, { id: 'ano', label: 'Ano' }]}
          value={periodo}
          onChange={setPeriodo}
          label="Período da visão geral"
          className="w-44"
        />
        {consulta.data && (
          <span className="text-label text-ink-2">{rotuloPeriodo(consulta.data.periodo, tipoDoPeriodo(consulta.data.periodo)).comparacao}</span>
        )}
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setModoTabela(!modoTabela)}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full bg-tile-2 px-3.5 text-body-sm font-semibold text-ink transition-colors hover:bg-ink/5',
            focusRing,
          )}
        >
          {modoTabela ? <LineChartIcon className="size-4" /> : <ReceiptTextIcon className="size-4" />}
          {modoTabela ? 'Ver gráficos' : 'Ver como tabela'}
        </button>
      </div>

      <ReadStateView<VisaoGeral>
        state={toReadState(consulta)}
        rows={5}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar a visão geral"
      >
        {(dados) => <Conteudo dados={dados} periodo={tipoDoPeriodo(dados.periodo)} modoTabela={modoTabela} onNavegar={onNavegar} />}
      </ReadStateView>
    </div>
  )
}

function Conteudo({
  dados,
  periodo,
  modoTabela,
  onNavegar,
}: {
  dados: VisaoGeral
  periodo: Periodo
  modoTabela: boolean
  onNavegar?: (destino: string) => void
}) {
  const ind = dados.indicadores
  const rotulo = rotuloPeriodo(dados.periodo, periodo)
  const previsao = resumoPrevisao(dados.acumulado, dados.meta)
  const diaria = serieDiaria(dados.acumulado)
  const mensal = serieMensal(dados.acumulado)
  const semAtendimento = ind.atendimentos === 0 && ind.faturamento === 0
  const comparacao = rotulo.comparacao.replace('comparando com ', 'vs ')

  const ultimoRealizado = diaria.realizado[diaria.realizado.length - 1]
  const fimPrevisto = diaria.previsto[diaria.previsto.length - 1]
  const ariaAcumulado = [
    ultimoRealizado ? `Faturamento acumulado de ${money(ultimoRealizado.valor)} até o dia ${ultimoRealizado.dia}` : 'Sem faturamento realizado',
    fimPrevisto && fimPrevisto !== ultimoRealizado ? `previsão de ${money(fimPrevisto.valor)} no dia ${fimPrevisto.dia}` : null,
    dados.meta !== null ? `meta de ${money(dados.meta)}` : null,
  ]
    .filter(Boolean)
    .join('; ')

  const despesasTotal = dados.despesasPorTipo.fixa + dados.despesasPorTipo.variavel
  const div = dados.divisaoReceita ?? {
    faturamentoBruto: ind.faturamento,
    comissoesEquipe: Math.max(0, ind.faturamento - despesasTotal - ind.resultado),
    aluguelSublocadas: 0,
    despesasFixas: dados.despesasPorTipo.fixa,
    despesasVariaveis: dados.despesasPorTipo.variavel,
    resultadoSalao: ind.resultado,
    margemPct: ind.faturamento > 0 ? Math.round((ind.resultado * 1000) / ind.faturamento) / 10 : 0,
  }
  const gross = Math.max(0, div.faturamentoBruto)
  const pctOfGross = (v: number) => (gross > 0 ? Math.max(0, (v * 100) / gross) : 0)

  const grade = gradeOcupacao(dados.ocupacaoPorHora)
  const janela = dados.janelaOciosa

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.35fr_repeat(4,1fr)]">
        <KpiTile
          variant="accent"
          icon={<WalletIcon />}
          label="Faturamento"
          badge={rotulo.intervalo}
          moneyValue={ind.faturamento}
          moneyPrecision="integer"
          delta={ind.variacaoPct.faturamento}
          extraFooter={
            previsao.tipo && previsao.valor !== null ? (
              <div className="mt-1 grid grid-cols-2 border-t border-white/20 pt-2.5 text-micro">
                <div>
                  <span className="block text-white/85">{previsao.tipo === 'fechou' ? 'Fechou em' : 'Deve fechar em'}</span>
                  <b className="text-body-sm font-semibold text-white tabular-nums">{money(previsao.valor)}</b>
                </div>
                {previsao.pctMeta !== null && dados.meta !== null ? (
                  <div className="border-l border-white/20 pl-3">
                    <span className="block text-white/85">Meta</span>
                    <b className="text-body-sm font-semibold text-white tabular-nums">{previsao.pctMeta}%</b>
                    <small className="block text-white/80">de {money(dados.meta)}</small>
                  </div>
                ) : null}
              </div>
            ) : undefined
          }
          visual={
            previsao.tipo === 'deve-fechar'
              ? { kind: 'progress', currentPct: previsao.barraRealizado, forecastPct: previsao.barraPrevisto }
              : undefined
          }
        />

        <KpiTile
          icon={<HomeIcon />}
          label="Lucro líquido do salão"
          moneyValue={ind.resultado}
          moneyPrecision="integer"
          negative={ind.resultado < 0}
          subtitle={gross > 0 ? `Margem de ${div.margemPct.toFixed(1).replace('.', ',')}%` : undefined}
          visual={ind.series?.resultado ? { kind: 'capsules', points: ind.series.resultado } : undefined}
        />

        <KpiTile
          icon={<CalendarIcon />}
          label="Agenda ocupada"
          displayValue={`${Math.round(ind.ocupacaoPct)}%`}
          delta={ind.variacaoPct.ocupacaoPct}
          deltaComparison={comparacao}
          subtitle={ind.horasLivresRestantes !== undefined ? `${ind.horasLivresRestantes}h livres no período` : undefined}
          visual={{ kind: 'ring', pct: ind.ocupacaoPct }}
        />

        <KpiTile
          icon={<ReceiptTextIcon />}
          label="Ticket médio"
          moneyValue={ind.ticketMedio}
          moneyPrecision="integer"
          delta={ind.variacaoPct.ticketMedio}
          deltaComparison={comparacao}
          subtitle={`${ind.atendimentos} ${ind.atendimentos === 1 ? 'atendimento' : 'atendimentos'}`}
          visual={ind.series?.ticketMedio ? { kind: 'sparkline', points: ind.series.ticketMedio } : undefined}
        />

        {ind.retornoPct !== undefined ? (
          <KpiTile
            icon={<UsersIcon />}
            label="Clientes & Retorno"
            displayValue={`${ind.retornoPct}%`}
            subtitle={`${dados.clientes.retorno} recorrentes · ${dados.clientes.novas} novas`}
            visual={ind.series?.retorno ? { kind: 'capsules', points: ind.series.retorno } : undefined}
          />
        ) : (
          <KpiTile
            icon={<UsersIcon />}
            label="Atendimentos"
            displayValue={String(ind.atendimentos)}
            delta={ind.variacaoPct.atendimentos}
            deltaComparison={comparacao}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.65fr_1fr]">
        <Tile variant="glass" className="p-5">
          <div className="mb-3">
            <h3 className="text-title-sm font-semibold text-ink">
              {periodo === 'mes' ? `Faturamento acumulado · ${rotulo.titulo}` : `Faturamento por mês · ${rotulo.titulo}`}
            </h3>
            <p className="text-meta text-ink-2">
              {periodo === 'mes' ? 'linha cheia é realizado; tracejada é previsão' : 'mês claro é previsão'}
            </p>
          </div>
          {semAtendimento ? (
            <Vazio>Nenhum atendimento finalizado neste período</Vazio>
          ) : modoTabela ? (
            <TabelaSerie
              linhas={
                periodo === 'mes'
                  ? [...diaria.realizado, ...diaria.previsto.slice(1)].map((p) => ({ rotulo: `Dia ${p.dia}`, valor: p.valor, previsto: p.previsto }))
                  : mensal.map((m) => ({ rotulo: m.mes, valor: m.valor, previsto: m.previsto }))
              }
            />
          ) : periodo === 'mes' ? (
            <AreaTrajectoryChart
              totalDays={diaria.dias}
              current={diaria.realizado.map((p) => ({ day: p.dia, value: p.valor }))}
              forecast={diaria.previsto.map((p) => ({ day: p.dia, value: p.valor }))}
              previous={prepararSerieAnterior(dados.acumuladoAnterior, diaria.dias)}
              meta={dados.meta}
              todayBadgeLabel={ultimoRealizado ? moneyInteiro(ultimoRealizado.valor) : undefined}
              ariaLabel={ariaAcumulado}
            />
          ) : (
            <CapsuleBarChart
              mode="single"
              contrast="aa"
              ariaLabel="Faturamento por mês"
              items={mensal.map((m) => ({
                id: m.mes,
                label: m.mes,
                primaryValue: Math.max(0, m.valor ?? 0),
                future: m.previsto || m.valor === null,
                tooltip: m.valor !== null ? `${m.mes}: ${money(m.valor)}` : `${m.mes}: sem dados`,
              }))}
            />
          )}
        </Tile>

        <Tile variant="glass" className="p-5">
          <div className="mb-2">
            <h3 className="text-title-sm font-semibold text-ink">Para onde vai a receita</h3>
            <p className="text-meta text-ink-2">Divisão sobre o faturamento do período</p>
          </div>
          {semAtendimento && despesasTotal === 0 ? (
            <Vazio>Sem movimentação financeira para dividir</Vazio>
          ) : (
            <RevenueSplitArc
              contrast="aa"
              netValue={div.resultadoSalao}
              marginPct={gross > 0 ? div.margemPct : null}
              grossValue={gross}
              precision="integer"
              centerLabel={div.resultadoSalao < 0 ? 'Prejuízo líquido' : 'Sobrou pro salão'}
              items={[
                { id: 'eq', label: 'Equipe e comissões', value: div.comissoesEquipe, pct: pctOfGross(div.comissoesEquipe), tone: 'purple-light' },
                { id: 'de', label: 'Despesas fixas + variáveis', value: div.despesasFixas + div.despesasVariaveis, pct: pctOfGross(div.despesasFixas + div.despesasVariaveis), tone: 'coral' },
                ...(div.aluguelSublocadas > 0
                  ? [{ id: 'al', label: 'Aluguel de sublocadas (+)', value: div.aluguelSublocadas, pct: pctOfGross(div.aluguelSublocadas), tone: 'purple-dark' as const, includeInArc: false }]
                  : []),
                div.resultadoSalao < 0
                  ? { id: 'lu', label: 'Prejuízo líquido', value: div.resultadoSalao, pct: pctOfGross(Math.abs(div.resultadoSalao)), tone: 'coral', includeInArc: false }
                  : { id: 'lu', label: 'Lucro líquido do salão', value: div.resultadoSalao, pct: pctOfGross(div.resultadoSalao), tone: 'purple-dark' },
              ]}
            />
          )}
        </Tile>
      </div>

      <SecaoSeparador titulo="Serviços e equipe" />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <BlocoServicosRanking servicos={dados.servicos} adicionais={dados.adicionaisResumo} />
        <BlocoProfissionaisGrade profissionais={dados.profissionais} />
      </div>

      <SecaoSeparador titulo="Clientes" />
      <BlocoClientesAnalitico clientes={dados.clientes} />

      <SecaoSeparador titulo="Agenda e custos" />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.55fr_1fr]">
        <Tile variant="solid" className="p-5">
          <div className="mb-3">
            <h3 className="text-title-sm font-semibold text-ink">Ocupação por dia e hora</h3>
          </div>
          <OccupancyHeatmap
            days={grade.dias}
            hours={grade.horas}
            maxPct={grade.maximo}
            getValue={grade.valor}
            isIdleCell={janela ? (d, h) => d === janela.diaSemana && h >= janela.horaInicio && h < janela.horaFim : undefined}
            idleWindow={
              janela
                ? {
                    label: janela.rotulo,
                    potentialFormatted: janela.potencialReais > 0 ? `+${moneyInteiro(janela.potencialReais)}/mês` : null,
                  }
                : null
            }
            actionLabel={janela ? 'Ver clientes para chamar →' : undefined}
            contrast="aa"
            actionHref={janela ? '/clientes' : undefined}
          />
        </Tile>
        <BlocoDespesasCategoria
          categorias={dados.despesasPorCategoria}
          despesas={dados.despesasPorTipo}
          faturamento={ind.faturamento}
          onNavegar={onNavegar}
        />
      </div>
    </div>
  )
}
