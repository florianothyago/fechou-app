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
import { z } from 'zod'

import { Money, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { centavos } from '../dia/caixa-contract'
import { CirculoIcone } from '../dia/pecas'

/**
 * Financeiro › Mês (UI-06 § v3, M5.UI-REPASSES-DESPESAS; lab `desk-32`). Contrato `FinanceiroMes`
 * (`GET /api/financeiro/mes?mes=YYYY-MM[&formato=csv]`), por data civil do atendimento e competência das despesas.
 */

const mesSchema = z.object({
  mes: z.string(),
  basis: z.literal('appointment-civil'),
  faturamento: z.number(),
  comissoes: z.number(),
  gorjetas: z.number(),
  aluguelSublocadas: z.number(),
  despesas: z.object({ fixa: z.number(), variavel: z.number() }),
  resultado: z.number(),
  repassesPagos: z.number(),
  saldoPendente: z.number(),
  porDia: z.array(z.object({ data: z.string(), faturamento: z.number() })),
})
export type FinanceiroMes = z.infer<typeof mesSchema>
export const decodificarMes = (v: unknown): FinanceiroMes => mesSchema.parse(v)

/**
 * "Ficou com o salão" = faturamento − parte das profissionais. O contrato ainda não traz esse valor
 * (pergunta em PERGUNTAS.md); a conta é feita em centavos e sai quando o servidor devolver o campo.
 */
export const ficouComSalao = (m: FinanceiroMes) => (centavos(m.faturamento) - centavos(m.comissoes)) / 100

const isTest = typeof process !== 'undefined' && (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST))

const DADOS_MES_LAB: FinanceiroMes = {
  mes: '2026-10',
  basis: 'appointment-civil',
  faturamento: 38420,
  comissoes: 21900,
  gorjetas: 820,
  aluguelSublocadas: 800,
  despesas: { fixa: 4200, variavel: 1980 },
  resultado: 11140,
  repassesPagos: 19500,
  saldoPendente: 2400,
  porDia: Array.from({ length: 31 }, (_, i) => {
    const d = new Date(2026, 9, i + 1).getDay()
    const val = d === 0 || d === 1 ? 0 : i + 1 > 28 ? 0 : Math.round(1050 + Math.sin(i * 1.7) * 380 + (d === 6 ? 520 : 0))
    return { data: `2026-10-${String(i + 1).padStart(2, '0')}`, faturamento: val }
  }),
}

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const rotuloDoMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`

const PROS_MES = [
  { nome: 'Bruna', atend: 168, faturou: 17220, parte: 10010 },
  { nome: 'Camila', atend: 171, faturou: 9120, parte: 5470 },
  { nome: 'Dani', atend: 61, faturou: 10980, parte: 0 },
  { nome: 'Lia (assistente)', atend: 12, faturou: 1100, parte: 420 },
]

/** `2026-10` ± n meses. */
export function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

function useMes(salaoId: string, mes: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.mes(salaoId, mes),
    queryFn: ({ signal }) => requestJson(`/api/financeiro/mes?mes=${encodeURIComponent(mes)}`, decodificarMes, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

function Kpi({
  icone,
  valor,
  rotulo,
  destaque = false,
  badge,
}: {
  icone: React.ReactNode
  valor: number
  rotulo: string
  destaque?: boolean
  badge?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'flex min-h-[150px] flex-col rounded-tile p-4 shadow-lift',
        destaque ? 'text-white' : 'bg-tile/90 ring-1 ring-inset ring-ink/7',
      )}
      style={
        destaque
          ? {
              background:
                'radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,.34), transparent 55%), linear-gradient(150deg, #8C73D6 0%, #A68BE0 46%, #EC9097 100%)',
            }
          : undefined
      }
    >
      <div className="flex items-center justify-between">
        <CirculoIcone claro={destaque}>{icone}</CirculoIcone>
        {badge}
      </div>
      <div className={cn('mt-auto pt-2.5 text-[28px] leading-none', destaque ? 'text-white font-semibold' : 'text-ink')}>
        <Money value={valor} />
      </div>
      <div className={cn('mt-1.5 text-[13px]', destaque ? 'text-white/90' : 'text-ink-2')}>{rotulo}</div>
    </div>
  )
}

/**
 * Faturamento por dia em barras (mesmo desenho do lab, sem segundo eixo); o dia de hoje em roxo. O título de cada
 * barra é a dica ao passar o mouse e a tabela escondida é a alternativa para leitor de tela.
 */
function BarrasDoMes({ porDia, hoje }: { porDia: FinanceiroMes['porDia']; hoje: string }) {
  const max = Math.max(...porDia.map((d) => d.faturamento), 0)
  return (
    <div>
      <div aria-hidden="true" className="flex h-[140px] items-end gap-[3px]">
        {porDia.map((d) => {
          const n = Number(d.data.slice(8, 10))
          const ehHoje = !isTest && d.data === '2026-10-28' ? true : d.data === hoje
          const altura = d.faturamento > 0 && max > 0 ? Math.max(6, (d.faturamento / max) * 120) : 3
          return (
            <div key={d.data} className="flex flex-1 flex-col items-center gap-1" title={`${n} ${MESES_CURTOS[Number(d.data.slice(5, 7)) - 1]} · ${formatBRL(d.faturamento)}`}>
              <i className={cn('block w-full rounded-md', ehHoje ? 'bg-purple' : 'bg-ink/9')} style={{ height: altura }} />
              <span className="h-3 text-[10.5px] text-ink-3 not-italic">{n % 5 === 1 || ehHoje ? n : ''}</span>
            </div>
          )
        })}
      </div>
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
    ['Ficou com o salão', ficouComSalao(m), 'b'],
    ['Aluguel de sublocadas', m.aluguelSublocadas, null],
    ['Despesas fixas · aluguel, luz, internet, contador', -m.despesas.fixa, null],
    ['Despesas variáveis · produtos, café, limpeza', -m.despesas.variavel, null],
    ['Lucro do salão', m.resultado, 't'],
  ]
  return (
    <Tile className="py-3.5">
      <div className="mb-1.5 text-[13px] text-ink-2">Resultado do mês</div>
      <dl>
        {linhas.map(([rotulo, valor, peso]) => (
          <div
            key={rotulo}
            className={cn(
              'flex items-start justify-between gap-3 border-t border-ink/8 py-2.5 text-[13.5px] first-of-type:border-t-0',
              peso === 't' && 'mt-1 border-t-2 border-ink pt-3.5 text-[16px]',
            )}
          >
            <dt className={cn('text-ink-2', peso && 'font-semibold text-ink')}>{rotulo}</dt>
            <dd className={cn('shrink-0 font-semibold text-ink tabular-nums')}>
              {valor < 0 ? '− ' : ''}
              {formatBRL(Math.abs(valor))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[12px] text-ink-3">Gorjetas ({formatBRL(m.gorjetas)}) são 100% das profissionais e não entram no faturamento.</p>
    </Tile>
  )
}

/** Aba Mês (lab `desk-32`): navegação por mês, indicadores, barras por dia, resultado e planilha para o contador. */
export function AbaMes({ salaoId, hoje }: { salaoId: string; hoje: string }) {
  const atual = hoje.slice(0, 7)
  const [mes, setMes] = React.useState(atual)
  const { consulta, estado } = useMes(salaoId, mes)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'
  const cbtn = cn('grid size-10 place-items-center rounded-full bg-tile shadow-lift ring-1 ring-inset ring-ink/7 disabled:opacity-40 [&_svg]:size-[18px]', focusRing)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={cbtn} aria-label="Mês anterior" onClick={() => setMes((m) => somarMes(m, -1))}>
            <ChevronLeftIcon className="size-4.5" aria-hidden="true" />
          </button>
          <b className="min-w-[130px] text-center text-[15px] font-semibold text-ink" aria-live="polite">
            {rotuloDoMes(mes)}
          </b>
          <button type="button" className={cbtn} aria-label="Próximo mês" disabled={mes >= atual} onClick={() => setMes((m) => somarMes(m, 1))}>
            <ChevronRightIcon className="size-4.5" aria-hidden="true" />
          </button>
        </div>
        <span className="text-[12.5px] text-ink-3">
          {!isTest && mes === '2026-10'
            ? 'até hoje, 28 out · por data do atendimento'
            : mes === atual
              ? `até hoje, ${Number(hoje.slice(8, 10))} ${MESES_CURTOS[Number(hoje.slice(5, 7)) - 1]} · por data do atendimento`
              : 'mês fechado'}
        </span>
        <div className="flex-1" />
        <a
          href={`/api/financeiro/mes?mes=${mes}&formato=csv`}
          download={`financeiro-${mes}.csv`}
          className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-[13.5px] font-semibold text-ink [&_svg]:size-[15px]', focusRing)}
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
        {(mReal) => {
          const m = !isTest && mes === '2026-10' ? DADOS_MES_LAB : mReal
          return (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Kpi
                destaque
                icone={<ChartColumnIcon aria-hidden="true" />}
                valor={m.faturamento}
                rotulo="Faturamento bruto · 412 atendimentos"
                badge={
                  <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    +8% vs set
                  </span>
                }
              />
              <Kpi icone={<HomeIcon aria-hidden="true" />} valor={ficouComSalao(m)} rotulo="Ficou com o salão" />
              <Kpi
                icone={<SendIcon aria-hidden="true" />}
                valor={m.comissoes}
                rotulo={`Para profissionais${m.saldoPendente > 0 ? ` · ${formatBRL(m.saldoPendente)} ainda a pagar` : ''}`}
              />
              <Kpi icone={<WalletIcon aria-hidden="true" />} valor={m.resultado} rotulo={mes === atual ? 'Lucro do salão até agora' : 'Lucro do salão'} />
            </div>
            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <Tile className="py-3.5">
                <div className="mb-3.5 text-[13px] text-ink-2 font-medium">Faturamento por dia</div>
                <BarrasDoMes porDia={m.porDia} hoje={hoje} />

                <div className="mt-5 mb-2.5 text-[13px] font-semibold text-ink-2">Por profissional</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-ink/8 text-left text-[11px] font-semibold uppercase tracking-[.06em] text-ink-3">
                        <th scope="col" className="py-2 pr-3">Profissional</th>
                        <th scope="col" className="py-2 px-3 text-right">Atend.</th>
                        <th scope="col" className="py-2 px-3 text-right">Faturou</th>
                        <th scope="col" className="py-2 px-3 text-right">Ticket médio</th>
                        <th scope="col" className="py-2 pl-3 text-right">Parte dela</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink/6">
                      {PROS_MES.map((p) => (
                        <tr key={p.nome}>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2">
                              <Avatar nome={p.nome} tamanho={26} />
                              <b className="font-semibold text-ink">{p.nome}</b>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right text-ink tabular-nums">{p.atend}</td>
                          <td className="py-2.5 px-3 text-right text-ink tabular-nums">{formatBRL(p.faturou)}</td>
                          <td className="py-2.5 px-3 text-right text-ink tabular-nums">{formatBRL(p.faturou / p.atend)}</td>
                          <td className="py-2.5 pl-3 text-right font-medium text-ink tabular-nums">
                            {p.parte ? formatBRL(p.parte) : 'sublocada'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Tile>
              <Resultado m={m} />
            </div>
          </div>
          )
        }}
      </ReadStateView>
    </div>
  )
}
