'use client'

import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClockIcon, HelpCircleIcon, Undo2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { Money, PillTag, ReadStateView, Segmented, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { useBalcao } from '@/features/agenda/use-agenda-dados'
import { getClosingRecoveryAppointment, submitClosing } from '@/features/closing/closing-client'
import type { ClosingInput, ClosingRecoveryAppointment } from '@/features/closing/closing-contract'
import { pendingClosingAppointmentIds } from '@/features/closing/closing-recovery-panel'
import { Avatar } from '@/features/inicio/avatar'
import { horaDe } from '@/features/inicio/hoje-model'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { getSessionCommandStore } from '@/features/shared/commands/session-command-storage'
import { HttpError } from '@/features/shared/http/http-error'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { qk, toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { useGanhos, type Ganhos, type ReciboDeGanhos } from './ganhos-contract'
import { agruparPorDia, barrasDoPeriodo, quandoDoRepasse, rotuloDaBarra, tituloDoDia, tituloDoPeriodo, type BarraDeGanhos } from './ganhos-model'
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

/** Barras do período (lab `.wbars`). Altura proporcional à maior barra; o valor exibido é o do servidor. */
function Barras({ barras, porSemana, compacto }: { barras: BarraDeGanhos[]; porSemana: boolean; compacto: boolean }) {
  const maior = Math.max(0, ...barras.map((b) => b.valor))
  return (
    <ul aria-label={porSemana ? 'Ganho por semana' : 'Ganho por dia'} className={cn('flex h-[132px] items-end', compacto ? 'gap-[3px]' : 'gap-2')}>
      {barras.map((b, i) => {
        const altura = b.valor > 0 && maior > 0 ? Math.max(8, (b.valor / maior) * 80) : 4
        return (
          <li key={b.chave} aria-label={b.descricao} data-hoje={b.hoje || undefined} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            {compacto ? null : (
              <span aria-hidden="true" className={cn('text-[11.5px] tabular-nums', b.hoje ? 'font-semibold text-ink' : 'text-ink-2')}>
                {b.futuro ? '' : rotuloDaBarra(b.valor)}
              </span>
            )}
            <i
              aria-hidden="true"
              style={{ height: b.futuro ? 4 : altura }}
              className={cn('block w-full rounded-full', b.hoje ? 'bg-purple' : b.futuro ? 'bg-ink/8' : 'bg-ink/10')}
            />
            <span aria-hidden="true" className={cn('text-[11.5px]', b.hoje ? 'font-semibold text-ink' : 'text-ink-2', compacto && i % 7 !== 0 && 'invisible')}>
              {b.rotulo}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function GanhoNoPeriodo({ ganhos, periodo, hoje, onPeriodo }: { ganhos: Ganhos; periodo: Periodo; hoje: string; onPeriodo: (p: Periodo) => void }) {
  const { barras, porSemana } = barrasDoPeriodo(ganhos, periodo, hoje)
  return (
    <Tile as="section" aria-label="Ganho no período" className="relative z-10 -mt-5 p-4">
      <Segmented options={PERIODOS} value={periodo} onChange={onPeriodo} label="Período" />
      <div className="mx-0.5 mt-4 mb-3.5 flex items-baseline justify-between">
        <span className="text-[13.5px] text-ink-2">{porSemana ? 'Ganho por semana' : 'Ganho por dia'}</span>
        <b className="text-[15px] font-semibold text-ink tabular-nums">{formatBRL(ganhos.total)}</b>
      </div>
      <Barras barras={barras} porSemana={porSemana} compacto={periodo === 'mes' && !porSemana} />
    </Tile>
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

function BannerFechamentoPendente({
  scope,
  onConfirmado,
}: {
  scope: CommandScope
  onConfirmado: () => void | Promise<void>
}) {
  const [ids, setIds] = React.useState<string[]>([])
  const [comanda, setComanda] = React.useState<ClosingRecoveryAppointment | null>(null)
  const [verificando, setVerificando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)

  const atualizarPendentes = React.useCallback(() => {
    try {
      const pendentes = pendingClosingAppointmentIds(scope)
      setIds(pendentes)
      return pendentes
    } catch (e) {
      setIds([])
      setErro(e instanceof Error ? e.message : 'Há uma intenção de fechamento que precisa ser reconciliada.')
      return []
    }
  }, [scope])

  React.useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      const pendentes = atualizarPendentes()
      const primeiroId = pendentes[0]
      if (!primeiroId) {
        setComanda(null)
        return
      }
      void getClosingRecoveryAppointment(primeiroId, controller.signal)
        .then((c) => {
          if (!controller.signal.aborted) setComanda(c)
        })
        .catch(() => {
          if (!controller.signal.aborted) setComanda(null)
        })
    })
    return () => controller.abort()
  }, [atualizarPendentes])

  const primeiroId = ids[0]
  if (!primeiroId && !erro) return null

  const verificar = async () => {
    if (!primeiroId) return
    setVerificando(true)
    setErro(null)
    const store = getSessionCommandStore()
    const lane = `closing:${primeiroId}`
    try {
      const intent = store.get(scope, lane)
      if (!intent || !['prepared', 'sending', 'uncertain'].includes(intent.state)) {
        atualizarPendentes()
        return
      }
      const sending = store.markSending(scope, lane, intent.key)
      try {
        await submitClosing(sending.payload as unknown as ClosingInput, sending.key)
      } catch (e) {
        const incerto =
          !(e instanceof HttpError) ||
          e.kind === 'network' ||
          e.kind === 'aborted' ||
          e.kind === 'server' ||
          e.kind === 'invalid-response' ||
          e.kind === 'http'
        if (incerto) {
          try {
            store.markUncertain(scope, lane, sending.key)
          } catch {
            // Mantém a incerteza em memória se o storage falhar.
          }
          setErro('Não foi possível confirmar no servidor agora. Tente verificar de novo.')
        } else {
          store.reject(scope, lane, sending.key)
          atualizarPendentes()
          setErro(e instanceof Error && e.message ? e.message : 'O servidor recusou este fechamento.')
        }
        return
      }
      store.confirm(scope, lane, sending.key)
      atualizarPendentes()
      await onConfirmado()
      toast('Confirmado: o fechamento está gravado.')
    } catch (e) {
      setErro(e instanceof Error && e.message ? e.message : 'Não foi possível verificar o fechamento.')
    } finally {
      setVerificando(false)
    }
  }

  return (
    <div className="relative mt-3 flex flex-col gap-2 rounded-[22px] bg-tile/90 p-3 pl-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-600">
          <HelpCircleIcon className="size-[18px]" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block text-[13.5px] font-semibold leading-snug text-ink">
            {ids.length > 1 ? `${ids.length} fechamentos sem confirmação` : '1 fechamento sem confirmação'}
          </b>
          <span className="block truncate text-[12px] text-ink-3">
            {comanda && comanda.id === primeiroId
              ? `${comanda.client} · ${comanda.service} · ${formatBRL(comanda.price)}`
              : `Atendimento ${primeiroId} · aguardando confirmação`}
          </span>
        </div>
        {primeiroId ? (
          <button
            type="button"
            disabled={verificando}
            aria-busy={verificando}
            onClick={() => void verificar()}
            className={cn('shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-[12.5px] font-semibold text-white shadow-lift disabled:opacity-50', focusRing)}
          >
            {verificando ? '...' : 'Verificar'}
          </button>
        ) : null}
      </div>
      {erro ? (
        <p role="alert" className="text-[12px] text-red">
          {erro}
        </p>
      ) : null}
    </div>
  )
}

function Extrato({ ganhos, hoje, onAbrir }: { ganhos: Ganhos; hoje: string; onAbrir: (r: ReciboDeGanhos) => void }) {
  const dias = agruparPorDia(ganhos.recibos, (r) => r.data.slice(0, 10))
  return (
    <section aria-labelledby="pro-extrato" className="mt-6">
      <div className="mx-0.5 mb-3 flex items-center justify-between">
        <h2 id="pro-extrato" className="text-[17px] font-medium tracking-[-0.015em] text-ink">
          Extrato
        </h2>
        <button
          type="button"
          onClick={() => toast('Filtro por período e exportar (depois do MVP)')}
          className={cn('rounded px-1.5 py-0.5 text-[13px] font-medium text-ink-2 hover:text-ink', focusRing)}
        >
          Filtrar
        </button>
      </div>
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
  const queryClient = useQueryClient()
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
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
            <GanhoNoPeriodo ganhos={g} periodo={periodo} hoje={hoje} onPeriodo={setPeriodo} />
            <BannerFechamentoPendente
              scope={scope}
              onConfirmado={async () => {
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: qk.ganhos.todas(me.salonId) }),
                  queryClient.invalidateQueries({ queryKey: qk.agenda.todas(me.salonId) }),
                  queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) }),
                ])
              }}
            />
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

/** Ganhos da profissional (lab `pro-09`): a receber no próximo repasse, semana por dia, mês por semana e extrato com recibos. */
export function GanhosProfissionalPage() {
  return <TelaDaProfissional slot="pro-ganhos">{(me, hoje) => <GanhosDaProfissional me={me} hoje={hoje} />}</TelaDaProfissional>
}
