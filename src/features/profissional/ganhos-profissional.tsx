'use client'

import * as React from 'react'
import { ClockIcon, HelpCircleIcon, Undo2Icon } from 'lucide-react'

import { Money, PillTag, ReadStateView, Segmented, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { useBalcao } from '@/features/agenda/use-agenda-dados'
import { Avatar } from '@/features/inicio/avatar'
import { horaDe, semanaCurta } from '@/features/inicio/hoje-model'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { useGanhos, type Ganhos, type ReciboDeGanhos } from './ganhos-contract'
import { agruparPorDia, quandoDoRepasse, rotuloDaBarra, tituloDoDia, tituloDoPeriodo } from './ganhos-model'
import { CorpoDoRecibo, ReciboFolha } from './recibo-folha'

type Periodo = 'semana' | 'mes'

const PERIODOS = [
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mês' },
] as const

function Destaque({ ganhos, hoje }: { ganhos: Ganhos; hoje: string }) {
  const [ajuda, setAjuda] = React.useState(false)
  const idAjuda = React.useId()
  return (
    <section aria-label="A receber no próximo repasse" data-slot="pro-ganhos-destaque" className="glass-accent rounded-hero p-5 pb-6 text-white">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[14px] font-medium text-white/90">A receber no próximo repasse</span>
        <button
          type="button"
          aria-label="Como é calculado"
          aria-expanded={ajuda}
          aria-controls={idAjuda}
          onClick={() => setAjuda((v) => !v)}
          className={cn('-m-2 grid size-11 place-items-center rounded-full text-white/90', focusRing)}
        >
          <HelpCircleIcon className="size-[19px]" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1 text-[46px] leading-tight">
        <Money value={ganhos.saldoAPagar} />
      </div>
      <p id={idAjuda} hidden={!ajuda} className="mt-1 text-[12.5px] text-white/90">
        Soma das suas partes ainda não repassadas. O repasse sai por Pix e é registrado pelo salão.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ganhos.proximoRepasse ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1.5 text-[12.5px] font-medium ring-1 ring-inset ring-white/35">
            <ClockIcon className="size-[13px]" aria-hidden="true" />
            {quandoDoRepasse(ganhos.proximoRepasse.quando, hoje)}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1.5 text-[12.5px] font-medium ring-1 ring-inset ring-white/35">Pix</span>
      </div>
    </section>
  )
}

/** Barras por dia (lab `.wbars`). Altura proporcional ao maior dia; o valor exibido é o do servidor. */
function Barras({ ganhos, hoje, mes }: { ganhos: Ganhos; hoje: string; mes: boolean }) {
  const maior = Math.max(0, ...ganhos.serie.map((d) => d.total))
  return (
    <>
      <ul aria-label="Ganho por dia" className={cn('flex h-[132px] items-end', mes ? 'gap-[3px]' : 'gap-2')}>
        {ganhos.serie.map((d) => {
          const futuro = d.data > hoje
          const ehHoje = d.data === hoje
          const altura = d.total > 0 && maior > 0 ? Math.max(8, (d.total / maior) * 80) : 4
          const rotulo = mes ? String(Number(d.data.slice(8, 10))) : semanaCurta(d.data)
          return (
            <li
              key={d.data}
              aria-label={`${rotulo}: ${futuro ? 'ainda não chegou' : formatBRL(d.total)}`}
              data-hoje={ehHoje || undefined}
              className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
            >
              {mes ? null : (
                <span aria-hidden="true" className={cn('text-[11.5px] tabular-nums', ehHoje ? 'font-semibold text-ink' : 'text-ink-2')}>
                  {futuro ? '' : rotuloDaBarra(d.total)}
                </span>
              )}
              <i
                aria-hidden="true"
                style={{ height: futuro ? 4 : altura }}
                className={cn('block w-full rounded-full', ehHoje ? 'bg-purple' : futuro ? 'bg-ink/8' : 'bg-ink/10')}
              />
              <span
                aria-hidden="true"
                className={cn('text-[11.5px]', ehHoje ? 'font-semibold text-ink' : 'text-ink-2', mes && Number(d.data.slice(8, 10)) % 7 !== 1 && 'invisible')}
              >
                {rotulo}
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function LinhaDoExtrato({ recibo, onAbrir }: { recibo: ReciboDeGanhos; onAbrir: () => void }) {
  const estorno = recibo.minhaParte < 0
  return (
    <li className="border-t border-hair first:border-t-0">
      <button type="button" onClick={onAbrir} className={cn('flex w-full items-center gap-3 px-4 py-3 text-left', focusRing)}>
        <Avatar nome={recibo.cliente.nome} tamanho={38} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[14.5px] font-semibold text-ink">{recibo.cliente.nome}</b>
          <span className="block truncate text-[12.5px] text-ink-2">
            {horaDe(recibo.data)} · {recibo.servico.nome}
          </span>
          {estorno ? (
            <PillTag tone="bad" icon={<Undo2Icon aria-hidden="true" />} className="mt-1">
              Estorno
            </PillTag>
          ) : null}
        </span>
        <span className={cn('shrink-0 text-[14.5px] font-semibold tabular-nums', estorno ? 'text-ink-2' : 'text-ink')}>
          {estorno ? '−' : '+'} {formatBRL(Math.abs(recibo.minhaParte))}
        </span>
      </button>
    </li>
  )
}

function Extrato({ ganhos, hoje, onAbrir }: { ganhos: Ganhos; hoje: string; onAbrir: (r: ReciboDeGanhos) => void }) {
  const dias = agruparPorDia(ganhos.recibos, (r) => r.data.slice(0, 10))
  return (
    <section aria-labelledby="pro-extrato" className="mt-6">
      <h2 id="pro-extrato" className="mx-0.5 mb-3 text-[17px] font-medium tracking-[-0.015em] text-ink">
        Extrato
      </h2>
      {dias.length === 0 ? (
        <p className="rounded-tile bg-tile/90 p-4 text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
          Nenhum atendimento fechado neste período.
        </p>
      ) : (
        dias.map((dia) => (
          <div key={dia.data} className="mb-4">
            <h3 className="mx-0.5 mb-2 text-[12.5px] font-semibold text-ink-2">{tituloDoDia(dia.data, hoje)}</h3>
            <ul className="overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
              {dia.itens.map((r) => (
                <LinhaDoExtrato key={r.agendamentoId} recibo={r} onAbrir={() => onAbrir(r)} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

function GanhosDaProfissional({ me, hoje }: { me: ShellMe; hoje: string }) {
  const [periodo, setPeriodo] = React.useState<Periodo>('semana')
  const { consulta, estado } = useGanhos(me.salonId, periodo, hoje)
  const [recibo, setRecibo] = React.useState<ReciboDeGanhos | null>(null)
  const [reciboAberto, setReciboAberto] = React.useState(false)
  const ganhos = estado.status === 'ready' || estado.status === 'stale' ? estado.value : null

  return (
    <>
      <header className="pt-1 pb-4">
        <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink">Ganhos</h1>
        <p className="mt-0.5 text-[13.5px] text-ink-2">{ganhos ? tituloDoPeriodo(ganhos.periodo, periodo) : ' '}</p>
      </header>
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar seus ganhos"
        errorDescription="Nada foi apagado. Confira a internet e tente de novo."
        rows={5}
      >
        {(g) => (
          <>
            <Destaque ganhos={g} hoje={hoje} />
            <Tile as="section" aria-label="Ganho no período" className="relative z-10 -mt-5 p-4">
              <Segmented options={PERIODOS} value={periodo} onChange={setPeriodo} label="Período" />
              <div className="mx-0.5 mt-4 mb-3.5 flex items-baseline justify-between">
                <span className="text-[13.5px] text-ink-2">Ganho por dia</span>
                <b className="text-[15px] font-semibold text-ink tabular-nums">{formatBRL(g.total)}</b>
              </div>
              <Barras ganhos={g} hoje={hoje} mes={periodo === 'mes'} />
            </Tile>
            <Extrato
              ganhos={g}
              hoje={hoje}
              onAbrir={(r) => {
                setRecibo(r)
                setReciboAberto(true)
              }}
            />
            <ReciboFolha open={reciboAberto} onOpenChange={setReciboAberto}>
              {recibo ? <CorpoDoRecibo recibo={recibo} proximoRepasse={g.proximoRepasse} hoje={hoje} /> : null}
            </ReciboFolha>
          </>
        )}
      </ReadStateView>
    </>
  )
}

/** "Hoje" é a data civil do servidor (balcão do dia, mesma consulta do Início); o navegador não decide o dia. */
function ComHoje({ me, children }: { me: ShellMe; children: (hoje: string) => React.ReactNode }) {
  const { consulta, estado } = useBalcao(me.salonId, null)
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} errorTitle="Não foi possível abrir esta tela" rows={4}>
      {(balcao) => children(balcao.data)}
    </ReadStateView>
  )
}

export function TelaDaProfissional({ slot, children }: { slot: string; children: (me: ShellMe, hoje: string) => React.ReactNode }) {
  const sessao = useShellMe()
  return (
    <main data-slot={slot} className="mx-auto flex w-full max-w-md flex-col px-4 pt-3 pb-32">
      <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir esta tela" rows={3}>
        {(me) => <ComHoje me={me}>{(hoje) => children(me, hoje)}</ComHoje>}
      </ReadStateView>
    </main>
  )
}

/** Ganhos da profissional (lab `pro-09`): a receber no próximo repasse, semana/mês por dia e extrato com recibos. */
export function GanhosProfissionalPage() {
  return <TelaDaProfissional slot="pro-ganhos">{(me, hoje) => <GanhosDaProfissional me={me} hoje={hoje} />}</TelaDaProfissional>
}
