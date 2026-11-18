'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  CalendarIcon,
  ChartColumnIcon,
  HomeIcon,
  LineChartIcon,
  ReceiptTextIcon,
  ScissorsIcon,
  UsersIcon,
  WalletIcon,
} from 'lucide-react'

import { ReadStateView, Segmented, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import type { VisaoGeral } from '../api/visao-geral'
import { CardCabecalho, Delta, RingGauge, SecaoSeparador, StatTile, Vazio } from '../components/cartoes'
import { GraficoAcumulado, GraficoMensal } from '../components/graficos'
import { MapaOcupacao } from '../components/mapa-ocupacao'
import { useVisaoGeral } from '../hooks/use-visao-geral'
import {
  formatarVariacao, gradeOcupacao, money, moneyInteiro, pctDe, rankingServicos, resumoPrevisao,
  rotuloPeriodo, serieDiaria, serieMensal, ticketDe, tipoDoPeriodo, type Periodo,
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
        {dados => <Conteudo dados={dados} periodo={tipoDoPeriodo(dados.periodo)} modoTabela={modoTabela} onNavegar={onNavegar} />}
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

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[1.5fr_repeat(4,1fr)] gap-3">
        <div className="glass-accent flex min-w-0 flex-col gap-1 overflow-hidden rounded-panel p-4 text-white shadow-lift">
          <div className="flex w-full items-center gap-2">
            <span className="grid size-7 flex-none place-items-center rounded-lg bg-white/20 text-white">
              <WalletIcon className="size-4" />
            </span>
            <span className="whitespace-nowrap text-label font-medium text-white/90">Faturamento</span>
            <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-micro font-semibold text-white">{rotulo.intervalo}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <b className="text-display-lg leading-none font-semibold tracking-tight text-white">{money(ind.faturamento)}</b>
            <Delta variacao={formatarVariacao(ind.variacaoPct.faturamento)} claro />
          </div>
          {previsao.tipo && previsao.valor !== null && (
            <div className="mt-auto grid grid-cols-2 border-t border-white/20 pt-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-micro text-white/85">{previsao.tipo === 'fechou' ? 'Fechou em' : 'Deve fechar em'}</span>
                <b className="text-title leading-tight font-semibold text-white">{money(previsao.valor)}</b>
              </div>
              {previsao.pctMeta !== null && dados.meta !== null && (
                <div className="flex flex-col gap-0.5 border-l border-white/20 pl-3.5">
                  <span className="text-micro text-white/85">Meta</span>
                  <b className="text-title leading-tight font-semibold text-white">{previsao.pctMeta}%</b>
                  <small className="text-micro text-white/85">de {money(dados.meta)}</small>
                </div>
              )}
            </div>
          )}
          {previsao.tipo === 'deve-fechar' && (
            <div
              className="relative mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/25"
              role="img"
              aria-label={`Realizado ${money(previsao.realizado)}; previsão ${money(previsao.valor ?? 0)}`}
            >
              <i className="block h-full rounded-full bg-white" style={{ width: `${previsao.barraRealizado}%` }} />
              <s
                className="absolute top-0 h-full rounded-r-full bg-white/50"
                style={{ left: `${previsao.barraRealizado}%`, width: `${Math.max(0, previsao.barraPrevisto - previsao.barraRealizado)}%` }}
              />
            </div>
          )}
        </div>
        <StatTile icone={<ReceiptTextIcon className="size-4" />} label="Ticket médio" valor={money(ind.ticketMedio)}
          variacao={formatarVariacao(ind.variacaoPct.ticketMedio)} comparacao={comparacao} />
        <StatTile icone={<HomeIcon className="size-4" />} label="Resultado do salão" valor={moneyInteiro(ind.resultado)} negativo={ind.resultado < 0} />
        <StatTile icone={<CalendarIcon className="size-4" />} label="Agenda ocupada" valor={`${Math.round(ind.ocupacaoPct)}%`}
          variacao={formatarVariacao(ind.variacaoPct.ocupacaoPct)} comparacao={comparacao} />
        <StatTile icone={<UsersIcon className="size-4" />} label="Atendimentos" valor={String(ind.atendimentos)}
          variacao={formatarVariacao(ind.variacaoPct.atendimentos)} comparacao={comparacao} />
      </div>

      <Tile className="rounded-panel p-4">
        <CardCabecalho
          icone={<ChartColumnIcon className="size-4" />}
          titulo={periodo === 'mes' ? `Faturamento acumulado · ${rotulo.titulo}` : `Faturamento por mês · ${rotulo.titulo}`}
          subtitulo={periodo === 'mes' ? 'linha cheia é realizado; tracejada é previsão' : 'mês claro é previsão'}
        />
        {semAtendimento ? (
          <Vazio>Nenhum atendimento finalizado neste período</Vazio>
        ) : modoTabela ? (
          <TabelaSerie linhas={periodo === 'mes'
            ? [...diaria.realizado, ...diaria.previsto.slice(1)].map(p => ({ rotulo: `Dia ${p.dia}`, valor: p.valor, previsto: p.previsto }))
            : mensal.map(m => ({ rotulo: m.mes, valor: m.valor, previsto: m.previsto }))} />
        ) : periodo === 'mes' ? (
          <GraficoAcumulado realizado={diaria.realizado} previsto={diaria.previsto} dias={diaria.dias} meta={dados.meta} />
        ) : (
          <GraficoMensal meses={mensal} />
        )}
      </Tile>

      <SecaoSeparador titulo="Serviços e equipe" />
      <div className="grid grid-cols-2 gap-3">
        <Servicos servicos={dados.servicos} />
        <Profissionais profissionais={dados.profissionais} />
      </div>

      <SecaoSeparador titulo="Clientes" />
      <Tile className="rounded-panel p-4">
        <div className="grid grid-cols-[repeat(3,1fr)_auto] items-center gap-3">
          {([['Novas', dados.clientes.novas], ['Voltaram', dados.clientes.retorno], ['Sumidas', dados.clientes.sumidas]] as const).map(([r, v]) => (
            <div key={r} className="flex flex-col">
              <span className="text-label text-ink-2">{r}</span>
              <b className="text-heading font-semibold text-ink">{v}</b>
            </div>
          ))}
          <Link href="/clientes" className={cn('rounded-full bg-tile-2 px-3.5 py-2 text-body-sm font-semibold text-ink', focusRing)}>
            Ver clientes
          </Link>
        </div>
      </Tile>

      <SecaoSeparador titulo="Agenda e custos" />
      <div className="grid grid-cols-[1.6fr_1fr] gap-3">
        <Tile className="rounded-panel p-4">
          <CardCabecalho icone={<CalendarIcon className="size-4" />} titulo="Ocupação por dia e hora" />
          <MapaOcupacao grade={gradeOcupacao(dados.ocupacaoPorHora)} />
        </Tile>
        <Despesas despesas={dados.despesasPorTipo} faturamento={ind.faturamento} onNavegar={onNavegar} />
      </div>
    </div>
  )
}

function TabelaSerie({ linhas }: { linhas: { rotulo: string; valor: number | null; previsto: boolean }[] }) {
  return (
    <table className="w-full text-body">
      <thead>
        <tr className="border-b border-ink/8 text-left text-micro font-semibold tracking-wider text-ink-2 uppercase">
          <th className="px-2 py-2">Período</th>
          <th className="px-2 py-2 text-right">Valor</th>
        </tr>
      </thead>
      <tbody>
        {linhas.map(l => (
          <tr key={l.rotulo} className="border-t border-ink/6">
            <td className="px-2 py-1.5">{l.rotulo}{l.previsto ? ' (previsto)' : ''}</td>
            <td className="px-2 py-1.5 text-right tabular-nums">{l.valor === null ? '—' : money(l.valor)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Servicos({ servicos }: { servicos: VisaoGeral['servicos'] }) {
  const { top, resto, maior } = rankingServicos(servicos)
  return (
    <Tile className="rounded-panel p-4">
      <CardCabecalho icone={<ScissorsIcon className="size-4" />} titulo="Serviços" subtitulo="por faturamento" />
      {!top.length ? (
        <Vazio>Nenhum serviço finalizado neste período</Vazio>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {top.map(s => (
            <li key={s.servico.id} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-body">
                <span className="truncate text-ink" title={s.servico.nome}>{s.servico.nome}</span>
                <span className="flex-none text-ink-2 tabular-nums">
                  {money(s.faturamento)} · {s.atendimentos} {s.atendimentos === 1 ? 'atendimento' : 'atendimentos'}
                </span>
              </div>
              <i className="block h-1.5 rounded-full bg-purple-d" style={{ width: `${maior > 0 ? Math.max(2, (s.faturamento / maior) * 100) : 0}%` }} />
            </li>
          ))}
          {resto && (
            <li className="text-meta text-ink-2">
              e mais {resto.quantidade} {resto.quantidade === 1 ? 'serviço' : 'serviços'} · {money(resto.faturamento)}
            </li>
          )}
        </ul>
      )}
    </Tile>
  )
}

function Profissionais({ profissionais }: { profissionais: VisaoGeral['profissionais'] }) {
  return (
    <Tile className="rounded-panel p-4">
      <CardCabecalho icone={<UsersIcon className="size-4" />} titulo="Profissionais" subtitulo="faturou, ticket e agenda ocupada" />
      {!profissionais.length ? (
        <Vazio>Nenhuma profissional atendeu neste período</Vazio>
      ) : (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3 p-0">
          {profissionais.map(p => {
            const ticket = ticketDe(p.faturamento, p.atendimentos)
            return (
              <li key={p.profissional.id} className="flex min-w-0 flex-col gap-2 rounded-card bg-tile-2 p-3">
                <b className="truncate text-body font-semibold text-ink" title={p.profissional.nome}>{p.profissional.nome}</b>
                <div className="flex items-center gap-3">
                  <RingGauge pct={p.ocupacaoPct} label="agenda" sz={48} />
                  <dl className="m-0 flex min-w-0 flex-col">
                    <dt className="text-micro text-ink-2">Faturou</dt>
                    <dd className="m-0 text-meta font-semibold text-ink tabular-nums">{money(p.faturamento)}</dd>
                    <dt className="text-micro text-ink-2">Ticket</dt>
                    <dd className="m-0 text-meta text-ink tabular-nums">{ticket === null ? '—' : money(ticket)}</dd>
                  </dl>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Tile>
  )
}

function Despesas({
  despesas,
  faturamento,
  onNavegar,
}: {
  despesas: VisaoGeral['despesasPorTipo']
  faturamento: number
  onNavegar?: (destino: string) => void
}) {
  const total = despesas.fixa + despesas.variavel
  const pct = pctDe(total, faturamento)
  return (
    <Tile className="rounded-panel p-4">
      <CardCabecalho
        icone={<WalletIcon className="size-4" />}
        titulo="Despesas"
        direita={
          <button type="button" onClick={() => onNavegar?.('despesas')} className={cn('rounded-full px-2 text-label font-semibold text-purple-d', focusRing)}>
            Gerenciar
          </button>
        }
      />
      {total === 0 ? (
        <Vazio>Nenhuma despesa lançada</Vazio>
      ) : (
        <div className="flex flex-col gap-2">
          <b className="text-heading font-semibold text-ink">{money(total)}</b>
          {pct !== null && <span className="text-meta text-ink-2">{pct}% do faturamento</span>}
          <div className="flex h-2.5 overflow-hidden rounded-full bg-tile-2" role="img" aria-label={`Fixas ${money(despesas.fixa)}; variáveis ${money(despesas.variavel)}`}>
            <i className="block h-full bg-purple-d" style={{ width: `${(despesas.fixa / total) * 100}%` }} />
            <i className="block h-full bg-coral" style={{ width: `${(despesas.variavel / total) * 100}%` }} />
          </div>
          <div className="flex justify-between text-meta text-ink-2">
            <span>Fixas {money(despesas.fixa)}</span>
            <span>Variáveis {money(despesas.variavel)}</span>
          </div>
        </div>
      )}
    </Tile>
  )
}
