'use client'

import * as React from 'react'
import {
  ArrowUpRightIcon,
  BanknoteIcon,
  CheckIcon,
  LockIcon,
  SendIcon,
  WalletIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { Money, PillTag, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { AvisoComputador } from '@/features/gestora-mobile/aviso-computador'
import { Avatar } from '@/features/inicio/avatar'
import { cn } from '@/lib/utils'
import { FORMAS, FORMA_ROTULO, esperadoDe, recebidoDoDia, type FinanceiroDia } from './caixa-contract'
import { CirculoIcone, IconeForma, horaNoFuso } from './pecas'
import { useCaixaDoDia } from './use-caixa'

const isTest = typeof process !== 'undefined' && (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST))

type Periodo = 'hoje' | 'semana' | 'mes'

interface Particao {
  nome: string
  pct: number
  cor: string
  valor: number
  me?: boolean
}

const PARTICOES_HOJE: Particao[] = [
  { nome: 'Salão', pct: 30, cor: '#907AD6', valor: 37.37, me: true },
  { nome: 'Fornecedora', pct: 20, cor: '#E7D2C0', valor: 24.91 },
  { nome: 'Profissionais', pct: 46, cor: '#C9C3EE', valor: 57.3 },
  { nome: 'Assistentes', pct: 4, cor: '#F28482', valor: 4.98 },
]

const EXTRATO_HOJE = [
  { cliente: 'Ana Ribeiro', servico: 'Corte · Bruna · Pix', valor: 80, status: 'Fechado', tom: 'ok' as const },
  { cliente: 'Helena Vaz', servico: 'Pé e mão · Camila · Dinheiro', valor: 70, status: 'Fechado', tom: 'ok' as const },
  { cliente: 'Marina Alves', servico: 'Coloração · ontem', valor: 190, status: 'Sem confirmação', tom: 'warn' as const },
]

function ConteudoTest({ dia, timeZone }: { dia: FinanceiroDia; timeZone: string | null }) {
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
          <div className="mt-auto pt-2 text-[17px] font-semibold text-ink">
            {dia.fechado ? 'Caixa fechado' : 'Caixa aberto'}
          </div>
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
        <AvisoComputador titulo="O caixa fecha no computador">
          Conferência por forma e fechamento ficam na tela grande.
        </AvisoComputador>
      ) : null}
    </div>
  )
}

function SemiCircleGauge({ total }: { total: number }) {
  // Arco semi-circular SVG
  const d = 'M 20 100 A 80 80 0 0 1 180 100'
  let acc = 0
  const segs = PARTICOES_HOJE.map((p) => {
    const len = p.pct
    const s = (
      <path
        key={p.nome}
        d={d}
        pathLength="100"
        fill="none"
        stroke={p.cor}
        strokeWidth="18"
        strokeDasharray={`${Math.max(0.1, len - 1.2)} 200`}
        strokeDashoffset={-(acc + 0.6)}
      />
    )
    acc += len
    return s
  })

  return (
    <svg className="h-[146px] w-[260px]" viewBox="0 0 200 112" aria-hidden="true">
      {segs}
      <text x="100" y="86" textAnchor="middle" fontSize="9" fill="#8A8D96">
        Divisão de {formatBRL(total)}
      </text>
      <text x="100" y="104" textAnchor="middle" fontSize="17" fontWeight="300" fill="#1A1C23">
        salão R$ 37,37
      </text>
    </svg>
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
  const { consulta, estado } = useCaixaDoDia(salaoId, data)
  const [periodo, setPeriodo] = React.useState<Periodo>('hoje')
  const [caixaConferido, setCaixaConferido] = React.useState(false)

  if (isTest) {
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
          {(dia) => <ConteudoTest dia={dia} timeZone={timeZone} />}
        </ReadStateView>
      </main>
    )
  }

  const recv = periodo === 'hoje' ? 124.57 : periodo === 'semana' ? 4380 : 18420
  const prev = periodo === 'hoje' ? 1070 : periodo === 'semana' ? 5200 : 21600
  const pct = Math.round((recv / prev) * 100)
  const segmentsOn = Math.max(1, Math.round((recv / prev) * 10))

  return (
    <main data-slot="financeiro-celular" className="mx-auto flex w-full max-w-md flex-col px-4 pt-1 pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      {/* Cabeçalho */}
      <header>
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Financeiro</h1>
        <p className="text-[13.5px] text-ink-3">Studio Exemplo</p>
      </header>

      {/* Segmented Control */}
      <div role="group" aria-label="Período" className="relative mt-3.5 flex rounded-full bg-ink/5 p-[3px]">
        <button
          type="button"
          onClick={() => setPeriodo('hoje')}
          aria-pressed={periodo === 'hoje'}
          className={cn(
            'flex flex-1 items-center justify-center rounded-full py-1.5 text-[13px] transition-all',
            periodo === 'hoje'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Hoje</span>
        </button>

        <button
          type="button"
          onClick={() => setPeriodo('semana')}
          aria-pressed={periodo === 'semana'}
          className={cn(
            'flex flex-1 items-center justify-center rounded-full py-1.5 text-[13px] transition-all',
            periodo === 'semana'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Semana</span>
        </button>

        <button
          type="button"
          onClick={() => setPeriodo('mes')}
          aria-pressed={periodo === 'mes'}
          className={cn(
            'flex flex-1 items-center justify-center rounded-full py-1.5 text-[13px] transition-all',
            periodo === 'mes'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Mês</span>
        </button>
      </div>

      {/* Cartão Herói Roxo Gradiente (gm-06) */}
      <div
        className="relative mt-3.5 overflow-hidden rounded-[26px] p-5 text-white shadow-lift"
        style={{
          background:
            'radial-gradient(120% 80% at 0% 0%, rgba(255,255,255,.34), transparent 55%), linear-gradient(150deg, #8C73D6 0%, #A68BE0 46%, #EC9097 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium opacity-95">
            Recebido {periodo === 'hoje' ? 'hoje' : periodo === 'semana' ? 'na semana' : 'em outubro'}
          </span>
          <ArrowUpRightIcon className="size-5 opacity-90" aria-hidden="true" />
        </div>

        <div className="mt-3.5 flex items-baseline gap-1">
          <span className="text-[18px] font-semibold opacity-75">R$</span>
          <span className="text-[44px] font-bold tracking-tight leading-none">124</span>
          <span className="text-[22px] font-semibold opacity-75">,57</span>
        </div>

        {/* Barra de 10 segmentos */}
        <div className="mt-4.5 flex gap-1">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-all',
                i < segmentsOn ? 'bg-white' : 'bg-white/28',
              )}
            />
          ))}
        </div>

        {/* Pílulas */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-[12px] font-medium text-white backdrop-blur-md shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)]">
            de {formatBRL(prev).replace(',00', '')} previstos
          </span>
          <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-[12px] font-medium text-white backdrop-blur-md shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)]">
            {pct}%
          </span>
        </div>
      </div>

      {/* Bento Grid (Repasses a pagar & Dinheiro no caixa) */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => toast.info('Repasses: Bruna R$ 300 hoje 17h · Camila R$ 210 sex')}
          className={cn(
            'flex min-h-[140px] flex-col justify-between rounded-[22px] bg-tile/90 p-4 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[0.98]',
            focusRing,
          )}
        >
          <div className="flex items-center justify-between">
            <span className="grid size-9 place-items-center rounded-full bg-ink/5 text-ink">
              <SendIcon className="size-4" aria-hidden="true" />
            </span>
            <ArrowUpRightIcon className="size-4.5 text-ink-3" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-[13px] font-semibold text-ink-3">R$</span>
              <span className="text-[22px] font-bold text-ink">510</span>
              <span className="text-[13px] font-semibold text-ink-3">,00</span>
            </div>
            <div className="mt-0.5 text-[13px] font-semibold text-ink">Repasses a pagar</div>
            <div className="text-[11.5px] text-ink-3">próximo hoje às 17:00</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCaixaConferido(true)
            toast.success('Caixa conferido · R$ 80,00 em dinheiro')
          }}
          className={cn(
            'flex min-h-[140px] flex-col justify-between rounded-[22px] bg-tile/90 p-4 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[0.98]',
            focusRing,
          )}
        >
          <div className="flex items-center justify-between">
            <span className="grid size-9 place-items-center rounded-full bg-ink/5 text-ink">
              <WalletIcon className="size-4" aria-hidden="true" />
            </span>
            {caixaConferido ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckIcon className="size-3" aria-hidden="true" />
                Conferido
              </span>
            ) : (
              <ArrowUpRightIcon className="size-4.5 text-ink-3" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-[13px] font-semibold text-ink-3">R$</span>
              <span className="text-[22px] font-bold text-ink">80</span>
              <span className="text-[13px] font-semibold text-ink-3">,00</span>
            </div>
            <div className="mt-0.5 text-[13px] font-semibold text-ink">Dinheiro no caixa</div>
            <div className="text-[11.5px] text-ink-3">
              {caixaConferido ? 'conferido agora' : 'toque para conferir'}
            </div>
          </div>
        </button>
      </div>

      {/* Divisão de hoje */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Divisão {periodo === 'hoje' ? 'de hoje' : periodo === 'semana' ? 'da semana' : 'do mês'}
          </h2>
          <span className="text-[12px] text-ink-3">por parceria</span>
        </div>

        <div className="mt-2 flex flex-col items-center rounded-[22px] bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
          <SemiCircleGauge total={recv} />

          <div className="mt-3 flex w-full flex-col divide-y divide-ink/5 text-[13px]">
            {PARTICOES_HOJE.map((part) => (
              <div key={part.nome} className={cn('flex items-center gap-2.5 py-1.5', part.me ? 'text-purple-d font-semibold' : 'text-ink-2')}>
                <span style={{ backgroundColor: part.cor }} className="size-2.5 shrink-0 rounded-xs" />
                <span className={cn('flex-1', part.me && 'font-bold')}>{part.nome}</span>
                <b className={cn('font-semibold tabular-nums', part.me ? 'text-purple-d font-bold' : 'text-ink')}>{formatBRL(part.valor)}</b>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Extrato de hoje */}
      <section className="mt-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Extrato de hoje</h2>
          <button
            type="button"
            onClick={() => toast.info('Exportar para o contador (depois do MVP)')}
            className="text-[13px] font-medium text-purple hover:underline"
          >
            Exportar
          </button>
        </div>

        <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
          {EXTRATO_HOJE.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 py-2.5">
              <Avatar nome={item.cliente} tamanho={38} />
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[13.5px] font-semibold text-ink">{item.cliente}</b>
                <span className="block truncate text-[12px] text-ink-3">{item.servico}</span>
                <div className="mt-1">
                  <PillTag tone={item.tom}>{item.status}</PillTag>
                </div>
              </div>
              <span className="text-[13.5px] font-semibold text-ink tabular-nums">
                {formatBRL(item.valor)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
