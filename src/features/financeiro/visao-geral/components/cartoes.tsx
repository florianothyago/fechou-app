import * as React from 'react'
import Link from 'next/link'

import { CapsuleBarChart, DualBarList, ProfessionalPerfCard, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { VisaoGeral } from '../api/visao-geral'
import { formatarMesCurto, formatarOrigem, money, moneyInteiro, pctDe, rankingServicos, ticketDe } from '../model/visao-geral'

export function SecaoSeparador({ titulo }: { titulo: string }) {
  return (
    <div className="my-2 mt-4 flex items-center gap-3">
      <span className="whitespace-nowrap text-caption font-bold tracking-widest text-ink-2 uppercase">{titulo}</span>
      <i className="h-px flex-1 bg-hair" />
    </div>
  )
}

/** Texto de vazio dentro de um cartão. */
export function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="m-0 py-6 text-center text-body-sm text-ink-2">{children}</p>
}

export function BlocoClientesAnalitico({ clientes }: { clientes: VisaoGeral['clientes'] }) {
  const serieMensal = clientes.serieMensal ?? []
  const origens = clientes.porOrigem ?? []
  const perdas = clientes.perdas

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <Tile variant="solid" className="p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <div>
            <h3 className="text-title-sm font-semibold text-ink">Clientes atendidas</h3>
            <p className="text-meta text-ink-2">Recorrentes vs novas · últimos 6 meses</p>
          </div>
          <Link href="/clientes" className={cn('rounded-full bg-tile-2 px-3 py-1 text-label font-semibold text-ink', focusRing)}>
            Ver clientes
          </Link>
        </div>

        {serieMensal.length > 0 ? (
          <CapsuleBarChart
            mode="paired"
            contrast="aa"
            primaryLegend="Recorrentes"
            secondaryLegend="Novas"
            ariaLabel="Clientes atendidas nos últimos 6 meses"
            items={serieMensal.map((item, idx) => ({
              id: item.mes,
              label: formatarMesCurto(item.mes),
              primaryValue: item.recorrentes,
              secondaryValue: item.novas,
              active: idx === serieMensal.length - 1,
              tooltip: `${formatarMesCurto(item.mes)}: ${item.recorrentes} recorrentes, ${item.novas} novas`,
            }))}
          />
        ) : null}

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-hair pt-3">
          {([['Novas', clientes.novas], ['Voltaram', clientes.retorno], ['Sumidas', clientes.sumidas]] as const).map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <span className="text-label text-ink-2">{label}</span>
              <b className="text-heading font-light tracking-[-0.04em] text-ink tabular-nums">{value}</b>
            </div>
          ))}
        </div>
      </Tile>

      <Tile variant="solid" className="p-4">
        <div className="mb-3">
          <h3 className="text-title-sm font-semibold text-ink">De onde vieram as novas</h3>
          <p className="text-meta text-ink-2">Origem informada no cadastro ou link</p>
        </div>
        <DualBarList
          contrast="aa"
          emptyMessage="Nenhuma cliente nova neste período"
          items={origens.map((o) => ({
            id: o.origem,
            label: formatarOrigem(o.origem),
            grossValue: o.quantidade,
            formattedGross: String(o.quantidade),
            sharePct: o.pct,
            tone: 'purple',
          }))}
        />
      </Tile>

      <Tile variant="solid" className="p-4">
        <div className="mb-3">
          <h3 className="text-title-sm font-semibold text-ink">Perdas · faltas e cancelamentos</h3>
          <p className="text-meta text-ink-2">Receita deixada na mesa no período</p>
        </div>
        {perdas ? (
          <dl className="divide-y divide-hair border-t border-hair">
            <div className="flex items-center justify-between gap-2 py-2.5 text-body-sm">
              <dt className="text-ink-2">Faltas sem aviso</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {perdas.faltasQtd} {perdas.faltasQtd === 1 ? 'falta' : 'faltas'} · {money(perdas.faltasValor)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 text-body-sm">
              <dt className="text-ink-2">Cancelados</dt>
              <dd className="font-semibold text-ink tabular-nums">
                {perdas.canceladosQtd} · {money(perdas.canceladosValor)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 text-body-sm">
              <dt className="text-ink-2">Reincidentes</dt>
              <dd className="font-medium text-ink-2 tabular-nums">
                {perdas.clientesReincidentesQtd} {perdas.clientesReincidentesQtd === 1 ? 'cliente' : 'clientes'} ({perdas.faltasReincidentesQtd} faltas)
              </dd>
            </div>
          </dl>
        ) : (
          <Vazio>Sem faltas ou cancelamentos no período</Vazio>
        )}
      </Tile>
    </div>
  )
}

export function BlocoDespesasCategoria({
  categorias,
  despesas,
  faturamento,
  onNavegar,
}: {
  categorias?: VisaoGeral['despesasPorCategoria']
  despesas: VisaoGeral['despesasPorTipo']
  faturamento: number
  onNavegar?: (destino: string) => void
}) {
  const total = despesas.fixa + despesas.variavel
  const pct = pctDe(total, faturamento)
  const items =
    categorias && categorias.length > 0
      ? categorias.map((c) => ({
          id: `${c.categoria}-${c.tipo}`,
          label: c.categoria,
          subtitle: c.tipo === 'fixa' ? 'Fixa' : 'Variável',
          grossValue: c.valor,
          formattedGross: money(c.valor),
          sharePct: c.pct,
          tone: c.tipo === 'fixa' ? ('purple' as const) : ('coral' as const),
        }))
      : total > 0
        ? [
            { id: 'fixas', label: 'Fixas', grossValue: despesas.fixa, formattedGross: money(despesas.fixa), sharePct: pctDe(despesas.fixa, total), tone: 'purple' as const },
            { id: 'variaveis', label: 'Variáveis', grossValue: despesas.variavel, formattedGross: money(despesas.variavel), sharePct: pctDe(despesas.variavel, total), tone: 'coral' as const },
          ]
        : []

  return (
    <Tile variant="solid" className="p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <h3 className="text-title-sm font-semibold text-ink">Despesas</h3>
          {pct !== null && faturamento > 0 ? <p className="text-meta text-ink-2">{pct}% do faturamento</p> : null}
        </div>
        <button type="button" onClick={() => onNavegar?.('despesas')} className={cn('rounded-full px-2.5 py-1 text-label font-semibold text-purple-ink hover:bg-purple-50', focusRing)}>
          Gerenciar
        </button>
      </div>

      {total === 0 ? (
        <Vazio>Nenhuma despesa lançada</Vazio>
      ) : (
        <div className="space-y-3">
          <b className="block text-heading font-light tracking-[-0.04em] text-ink tabular-nums">{money(total)}</b>
          <DualBarList
            contrast="aa"
            items={items}
            footerLeft={`Fixas ${money(despesas.fixa)}`}
            footerRight={`Variáveis ${money(despesas.variavel)}`}
          />
        </div>
      )}
    </Tile>
  )
}

export function TabelaSerie({ linhas }: { linhas: { rotulo: string; valor: number | null; previsto: boolean }[] }) {
  return (
    <table className="w-full text-body">
      <thead>
        <tr className="border-b border-ink/8 text-left text-micro font-semibold tracking-wider text-ink-2 uppercase">
          <th className="px-2 py-2">Período</th>
          <th className="px-2 py-2 text-right">Valor</th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.rotulo} className="border-t border-ink/6">
            <td className="px-2 py-1.5">
              {l.rotulo}
              {l.previsto ? ' (previsto)' : ''}
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums">{l.valor === null ? '—' : money(l.valor)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function BlocoServicosRanking({
  servicos,
  adicionais,
}: {
  servicos: VisaoGeral['servicos']
  adicionais?: VisaoGeral['adicionaisResumo']
}) {
  const { top, resto } = rankingServicos(servicos)
  return (
    <Tile variant="solid" className="p-5">
      <div className="mb-3">
        <h3 className="text-title-sm font-semibold text-ink">Serviços</h3>
        <p className="text-meta text-ink-2">por faturamento e ganho do salão</p>
      </div>
      {!top.length ? (
        <Vazio>Nenhum serviço finalizado neste período</Vazio>
      ) : (
        <DualBarList
          contrast="aa"
          items={top.map((s) => ({
            id: s.servico.id,
            label: s.servico.nome,
            subtitle: `${s.atendimentos} atend.`,
            grossValue: s.faturamento,
            formattedGross: money(s.faturamento),
            netSalonValue: s.liquidoSalao,
            netSalonLabel:
              s.liquidoSalao !== undefined
                ? `${moneyInteiro(s.liquidoSalao)} salão (${Math.round(s.margemSalaoPct ?? 0)}%)`
                : undefined,
          }))}
          extraNotice={resto ? `e mais ${resto.quantidade} ${resto.quantidade === 1 ? 'serviço' : 'serviços'} · ${money(resto.faturamento)}` : null}
          footerLeft={adicionais && adicionais.percentualAtendimentos > 0 ? `Adicionais vendidos em ${adicionais.percentualAtendimentos}% dos atendimentos` : undefined}
          footerRight={adicionais && adicionais.faturamentoTotal > 0 ? money(adicionais.faturamentoTotal) : undefined}
        />
      )}
    </Tile>
  )
}

export function BlocoProfissionaisGrade({ profissionais }: { profissionais: VisaoGeral['profissionais'] }) {
  return (
    <Tile variant="solid" className="p-5">
      <div className="mb-3">
        <h3 className="text-title-sm font-semibold text-ink">Profissionais</h3>
        <p className="text-meta text-ink-2">faturou, ticket, ocupação e retorno</p>
      </div>
      {!profissionais.length ? (
        <Vazio>Nenhuma profissional atendeu neste período</Vazio>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(195px,1fr))] gap-3">
          {profissionais.map((p) => {
            const ticket = p.ticketMedio ?? ticketDe(p.faturamento, p.atendimentos)
            return (
              <ProfessionalPerfCard
                contrast="aa"
                key={p.profissional.id}
                name={p.profissional.nome}
                specialty={p.especialidade}
                deltaPct={p.variacaoPct}
                revenueFormatted={money(p.faturamento)}
                ticketFormatted={ticket === null ? '—' : money(ticket)}
                occupancyPct={p.ocupacaoPct}
                returnPct={p.retornoPct}
              />
            )
          })}
        </div>
      )}
    </Tile>
  )
}
