'use client'

import * as React from 'react'
import { dataExtensa, duracaoTexto, horaDe, plural, primeiroNome } from '@/features/shared/formato'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRightIcon, CalendarDaysIcon, CalendarPlusIcon, CheckIcon, ClockIcon, LockIcon, ReceiptTextIcon, SearchIcon, UserRoundIcon, WalletIcon, ZapIcon } from 'lucide-react'

import { CommandSearch, Money, ReadStateView, Tile, formatBRL, type CommandSearchGroup } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { NotificationBell } from '@/features/shell'
import { ClosingFlow } from '@/features/fechamento'
import type { ClosingAppointment } from '@/features/fechamento'
import { ClosingRecoveryPanel } from '@/features/fechamento'
import type { ShellMe } from '@/features/shell'
import { qk } from '@/features/shared/query'
import { useAtualizadoHa } from '@/features/shared/live'
import { cn } from '@/lib/utils'
import { DetalheAtendimento } from './detalhe-atendimento'
import type { Hoje } from '@/features/agenda'
import { chegadas, livresTotalMin, montarRotina, saudacao } from '../model/hoje-model'
import { RotinaDoDia } from './rotina-do-dia'
import { Amanha, EquipeHoje, NaEspera, Oportunidades, ProximasChegadas } from './trilho-do-dia'
import { useHoje } from '@/features/agenda'

function CirculoIcone({ children, tom = 'padrao' }: { children: React.ReactNode; tom?: 'padrao' | 'ok' | 'claro' }) {
  return (
    <span
      className={cn(
        'grid size-10 place-items-center rounded-full border [&_svg]:size-[18px]',
        tom === 'claro' ? 'border-white/45 text-white' : 'border-ink/14 bg-white/55',
        tom === 'ok' ? 'text-green-ink' : tom === 'padrao' ? 'text-ink-2' : null,
      )}
    >
      {children}
    </span>
  )
}

function Numero({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mt-6 text-[44px] leading-none font-light tracking-[-0.04em] tabular-nums text-ink', className)}>{children}</div>
}

/** Ladrilho em destaque da gestora (lab `.tile.gl`): recebido hoje e o previsto do dia inteiro, ambos do servidor. */
function DinheiroDoDia({ dinheiro }: { dinheiro: NonNullable<Hoje['dinheiro']> }) {
  // Só a largura da barra; nenhum valor em dinheiro é calculado ou mostrado a partir desta conta.
  const fracao = dinheiro.previstoDia > 0 ? Math.min(1, dinheiro.recebido / dinheiro.previstoDia) : 0
  return (
    <Link
      href="/financeiro"
      className={cn('glass-accent block rounded-tile p-4 text-white transition-transform active:scale-[.985] motion-reduce:transition-none', focusRing)}
    >
      <div className="flex items-start justify-between">
        <CirculoIcone tom="claro">
          <WalletIcon aria-hidden="true" />
        </CirculoIcone>
        <ArrowUpRightIcon className="size-[18px]" aria-hidden="true" />
      </div>
      <Numero className="text-white">
        <Money value={dinheiro.recebido} />
      </Numero>
      <div className="mt-2 text-body-sm">Recebido hoje · de {formatBRL(dinheiro.previstoDia).replace(/,00$/, '')} previstos</div>
      <div aria-hidden="true" className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/25">
        <i className="block h-full rounded-full bg-white" style={{ width: `${Math.round(fracao * 100)}%` }} />
      </div>
    </Link>
  )
}

function Indicadores({ hoje, abertas, onAbrirRotina }: { hoje: Hoje; abertas: number; onAbrirRotina: () => void }) {
  const { chegaram, esperadas } = chegadas(hoje)
  const livres = livresTotalMin(hoje)
  return (
    <div data-slot="inicio-indicadores" className="grid gap-3.5 md:grid-cols-3">
      {hoje.dinheiro ? (
        <DinheiroDoDia dinheiro={hoje.dinheiro} />
      ) : (
        <Tile variant="glass" aria-label="Clientes que já chegaram hoje">
          <CirculoIcone>
            <UserRoundIcon aria-hidden="true" />
          </CirculoIcone>
          <Numero>
            {chegaram}
            <span className="text-[.5em] opacity-60"> de {esperadas}</span>
          </Numero>
          <div className="mt-2 text-body-sm text-ink-2">Clientes que já chegaram hoje</div>
        </Tile>
      )}

      <Link
        href="/agenda"
        className={cn('relative block overflow-hidden rounded-tile bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none', focusRing)}
      >
        <div className="flex items-start justify-between">
          <CirculoIcone>
            <CalendarDaysIcon aria-hidden="true" />
          </CirculoIcone>
          <ArrowUpRightIcon className="size-[18px] text-ink-2" aria-hidden="true" />
        </div>
        <Numero>{hoje.ocupacaoPct}%</Numero>
        <div className="mt-2 text-body-sm text-ink-2">
          Agenda ocupada hoje · {livres > 0 ? `${duracaoTexto(livres)} livres daqui pra frente` : 'cheia daqui pra frente'}
        </div>
      </Link>

      <Tile as="article" aria-label="Coisas que precisam de você hoje">
        <CirculoIcone tom={abertas === 0 ? 'ok' : 'padrao'}>
          {abertas === 0 ? <CheckIcon aria-hidden="true" strokeWidth={2.4} /> : <ZapIcon aria-hidden="true" />}
        </CirculoIcone>
        <Numero className={abertas === 0 ? 'text-[26px]' : undefined}>{abertas === 0 ? 'Tudo em dia' : abertas}</Numero>
        <div className="mt-2 text-body-sm text-ink-2">
          {abertas === 0 ? 'nada esperando por você' : (
            <>
              {plural(abertas, 'coisa precisa', 'coisas precisam')} de você hoje ·{' '}
              <button type="button" onClick={onAbrirRotina} className={cn('rounded font-semibold text-purple-ink underline-offset-2 hover:underline', focusRing)}>
                ver a rotina
              </button>
            </>
          )}
        </div>
      </Tile>
    </div>
  )
}

function Cabecalho({ me, hoje, onBuscar }: { me: ShellMe; hoje: Hoje | null; onBuscar: () => void }) {
  const atualizado = useAtualizadoHa()
  return (
    <header className="flex flex-wrap items-center gap-3">
      <div className="min-w-[220px] flex-1">
        <div className="flex items-center gap-1.5 text-label text-ink-2">
          {hoje ? dataExtensa(hoje.data) : null}
          {hoje && atualizado ? ' · ' : null}
          {atualizado ? (
            <>
              <span className="size-[7px] rounded-full bg-green shadow-[0_0_0_3px_rgba(46,158,106,.16)]" aria-hidden="true" />
              {atualizado}
            </>
          ) : null}
        </div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
          {hoje ? saudacao(hoje) : 'Olá'}, {primeiroNome(me.nome)}
        </h1>
      </div>
      <NotificationBell salaoId={me.salonId} />
      <button
        type="button"
        onClick={onBuscar}
        className={cn(
          'inline-flex min-h-11 w-[min(100%,300px)] items-center gap-2.5 rounded-full bg-tile/90 px-4 text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7 md:min-h-10',
          focusRing,
        )}
      >
        <SearchIcon className="size-[17px]" aria-hidden="true" />
        <span className="flex-1 text-left">Buscar cliente ou atendimento</span>
        <kbd className="rounded-md bg-ink/6 px-1.5 text-micro font-semibold">/</kbd>
      </button>
      <Link
        href="/agenda?acao=chegou-sem-horario"
        className={cn('inline-flex min-h-11 items-center gap-2 rounded-full bg-tile-2 px-4 text-body font-semibold text-ink hover:bg-ink/8 md:min-h-10', focusRing)}
      >
        <ZapIcon className="size-[17px]" aria-hidden="true" />
        Chegou sem horário
      </Link>
      <Link
        href="/agenda"
        className={cn('inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-body font-semibold text-white hover:bg-action-h md:min-h-10', focusRing)}
      >
        <CalendarPlusIcon className="size-[18px]" aria-hidden="true" />
        Marcar horário
      </Link>
    </header>
  )
}

function gruposDeBusca(hoje: Hoje | null, abrir: (id: string) => void, irParaAgenda: () => void): CommandSearchGroup[] {
  const atendimentos = new Map<string, { id: string; cliente: string; servico: string; profissional: string; horario: string | null }>()
  hoje?.proximas.forEach((p) => atendimentos.set(p.agendamentoId, { id: p.agendamentoId, cliente: p.cliente.nome, servico: p.servico.nome, profissional: p.profissional.nome, horario: horaDe(p.horario) }))
  hoje?.naEspera.forEach((e) => atendimentos.set(e.agendamentoId, { id: e.agendamentoId, cliente: e.cliente.nome, servico: e.servico.nome, profissional: e.profissional.nome, horario: horaDe(e.horario) }))
  hoje?.emAtendimento.forEach((a) => {
    if (!atendimentos.has(a.agendamentoId)) atendimentos.set(a.agendamentoId, { id: a.agendamentoId, cliente: a.cliente.nome, servico: a.servico.nome, profissional: a.profissional.nome, horario: null })
  })

  const listaAtendimentos = [...atendimentos.values()].map((a) => ({
    id: `atendimento-${a.id}`,
    label: a.cliente,
    hint: [a.horario, a.servico, a.profissional].filter(Boolean).join(' · '),
    keywords: [a.servico, a.profissional],
    onSelect: () => abrir(a.id),
  }))

  const grupos: CommandSearchGroup[] = [
    {
      heading: 'Ações',
      items: [
        { id: 'acao-marcar', label: 'Marcar horário', hint: 'N', icon: <CalendarPlusIcon className="size-[18px]" aria-hidden="true" />, onSelect: irParaAgenda },
        { id: 'acao-fechar', label: 'Fechar comanda…', hint: 'F', icon: <ReceiptTextIcon className="size-[18px]" aria-hidden="true" />, onSelect: () => {} },
        { id: 'acao-bloquear', label: 'Bloquear horário', hint: 'B', icon: <LockIcon className="size-[18px]" aria-hidden="true" />, onSelect: () => {} },
      ],
    },
  ]

  if (listaAtendimentos.length > 0) {
    grupos.push({
      heading: 'Atendimentos de hoje',
      items: listaAtendimentos,
    })
  }

  return grupos
}

function ConteudoDoDia({ hoje, me, onAbrir }: { hoje: Hoje; me: ShellMe; onAbrir: (id: string) => void }) {
  const rotina = React.useMemo(() => montarRotina(hoje), [hoje])
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const rotinaRef = React.useRef<HTMLDivElement>(null)
  return (
    <>
      <Indicadores hoje={hoje} abertas={rotina.abertas} onAbrirRotina={() => rotinaRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
        <div ref={rotinaRef} className="scroll-mt-4">
          <RotinaDoDia rotina={rotina} onAbrir={onAbrir} scope={scope} />
        </div>
        <div className="flex flex-col gap-5">
          <NaEspera hoje={hoje} scope={scope} onAbrir={onAbrir} />
          <ProximasChegadas hoje={hoje} scope={scope} onAbrir={onAbrir} />
          <EquipeHoje hoje={hoje} />
          <Oportunidades hoje={hoje} />
          <Amanha hoje={hoje} />
        </div>
      </div>
    </>
  )
}

/**
 * Início do computador (gestora e recepcionista): a rotina do dia (lab `desk-01`, `desk-49`).
 * Dinheiro só aparece quando o servidor manda `dinheiro` (gestora); a recepcionista nunca o recebe (BR-AUT-007, DEC-027).
 * O cabeçalho e a busca ficam de pé mesmo quando a leitura do dia falha.
 */
export function InicioDesktop({ me }: { me: ShellMe }) {
  const router = useRouter()
  const { consulta, estado } = useHoje(me.salonId)
  const hoje = 'value' in estado ? estado.value : null
  const [selecionado, setSelecionado] = React.useState<string | null>(null)
  const [buscando, setBuscando] = React.useState(false)
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const queryClient = useQueryClient()
  const [fechando, setFechando] = React.useState<ClosingAppointment | null>(null)
  const [fechamentoAberto, setFechamentoAberto] = React.useState(false)
  const [revisao, setRevisao] = React.useState(0)
  const abrirFechamento = (comanda: ClosingAppointment) => {
    setSelecionado(null)
    setFechando(comanda)
    setFechamentoAberto(true)
  }
  const papelFechamento = me.papel === 'recepcionista' ? 'recepcionista' : 'gestor'

  const grupos = React.useMemo(
    () => gruposDeBusca(hoje, setSelecionado, () => router.push('/agenda')),
    [hoje, router],
  )

  return (
    <main data-slot="inicio-desktop" data-papel={me.papel} className="mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-5 py-6 lg:px-7">
      <Cabecalho me={me} hoje={hoje} onBuscar={() => setBuscando(true)} />
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar o dia"
        errorDescription="Nada foi apagado. A busca e a agenda continuam funcionando; tente de novo."
        rows={5}
      >
        {(valor) => <ConteudoDoDia hoje={valor} me={me} onAbrir={setSelecionado} />}
      </ReadStateView>
      {hoje ? (
        <DetalheAtendimento hoje={hoje} atendimentoId={selecionado} onFechar={() => setSelecionado(null)} scope={scope} papel={me.papel} onFecharComanda={abrirFechamento} />
      ) : null}
      <ClosingRecoveryPanel scope={scope} revision={revisao} onResume={abrirFechamento} />
      {fechando ? (
        <ClosingFlow
          key={`${scope.salonId}:${scope.userId}:${fechando.id}`}
          layout="panel"
          appointment={fechando}
          actor={{ role: papelFechamento }}
          scope={scope}
          open={fechamentoAberto}
          onOpenChange={setFechamentoAberto}
          loadAssignmentOptions={papelFechamento === 'gestor'}
          onConfirmed={async () => {
            setRevisao((r) => r + 1)
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) }),
              queryClient.invalidateQueries({ queryKey: qk.agenda.todas(me.salonId) }),
            ])
          }}
        />
      ) : null}
      <CommandSearch groups={grupos} open={buscando} onOpenChange={setBuscando} placeholder="Buscar cliente, atendimento, pagamento ou ação" />
    </main>
  )
}
