'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarPlusIcon, CheckIcon, ClockIcon, LockIcon, Loader2Icon, ReceiptTextIcon, ScissorsIcon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, ReadStateView, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { Balcao, BalcaoEmAtendimento, BalcaoNaEspera, BalcaoProxima } from '@/features/agenda/agenda-contract'
import { duracaoCurta, hm, paraMinutos, situacaoDe } from '@/features/agenda/agenda-model'
import { PainelMarcar, type PedidoDeMarcar } from '@/features/agenda/painel-marcar'
import { useBalcao, useDiaDaProfissional, useSessaoDaAgenda } from '@/features/agenda/use-agenda-dados'
import { ClosingFlow } from '@/features/closing/closing-flow'
import type { ClosingAppointment } from '@/features/closing/closing-contract'
import { ClosingRecoveryPanel } from '@/features/closing/closing-recovery-panel'
import { Avatar } from '@/features/inicio/avatar'
import { dataCurta, horaDe, minutosAgora, plural, primeiroNome, saudacao } from '@/features/inicio/hoje-model'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { useAtualizadoHa } from '@/features/shared/live'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { BloquearHorario } from './bloquear-horario'
import { explicarRecusaDeComecar, useChegouComecar } from './comandos-profissional'

function BotaoComecar({ me, id, jaChegou, rotulo }: { me: ShellMe; id: string; jaChegou: boolean; rotulo: string }) {
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const c = useChegouComecar(scope, id, jaChegou, () => toast('Atendimento começado.'))
  const enviando = c.status === 'sending'
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={enviando || !c.hydrated}
        aria-busy={enviando}
        onClick={() => void (c.status === 'uncertain' ? c.retry() : c.execute({ agendamentoId: id }))}
        className={cn('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action px-5 text-[15px] font-semibold text-white disabled:opacity-60', focusRing)}
      >
        {enviando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CheckIcon className="size-4" aria-hidden="true" />}
        {c.status === 'uncertain' ? 'Tentar de novo' : rotulo}
      </button>
      {c.status === 'rejected' ? (
        <p role="alert" className="text-[12.5px] text-red">
          {explicarRecusaDeComecar(c.error)}
        </p>
      ) : null}
    </div>
  )
}

function CartaoDaProxima({ me, balcao, agoraMin }: { me: ShellMe; balcao: Balcao; agoraMin: number }) {
  const espera: BalcaoNaEspera | undefined = balcao.naEspera[0]
  const proxima: BalcaoProxima | undefined = [...balcao.proximas].sort((a, b) => a.horario.localeCompare(b.horario))[0]
  const item = espera
    ? { id: espera.agendamentoId, cliente: espera.cliente, servico: espera.servico.nome, horario: espera.horario, duracao: null as number | null, jaChegou: true }
    : proxima
      ? { id: proxima.agendamentoId, cliente: proxima.cliente, servico: proxima.servico.nome, horario: proxima.horario, duracao: proxima.duracaoMin as number | null, jaChegou: false }
      : null

  if (!item) {
    return (
      <Tile as="section" aria-label="A seguir" className="p-5">
        <b className="text-[15px] font-semibold text-ink">Nada a seguir hoje</b>
        <p className="mt-1 text-[13.5px] text-ink-2">Sua agenda de hoje está livre. Marque um horário ou aproveite a folga.</p>
      </Tile>
    )
  }
  const inicio = paraMinutos(horaDe(item.horario))
  const faltam = inicio - agoraMin
  const quando = item.jaChegou ? 'já chegou' : faltam > 0 ? `em ${duracaoCurta(faltam)}` : faltam === 0 ? 'agora' : `atrasada ${duracaoCurta(-faltam)}`
  const c = item.cliente
  return (
    <Tile as="section" aria-label="A seguir" data-slot="pro-proxima" className="p-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <ClockIcon className="size-4" aria-hidden="true" />
          A seguir
        </span>
        <PillTag tone={item.jaChegou ? 'ok' : faltam < 0 ? 'warn' : 'bad'}>{quando}</PillTag>
      </div>
      <div className="mt-4 flex items-center gap-3.5">
        <Avatar nome={c.nome} tamanho={52} />
        <div className="min-w-0">
          <b className="block truncate text-[19px] font-semibold tracking-[-0.01em] text-ink">{c.nome}</b>
          <span className="block text-[13px] text-ink-2">
            {horaDe(item.horario)}
            {item.duracao ? ` – ${hm(inicio + item.duracao)}` : ''} · {item.servico}
          </span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {c.primeiraVisita ? <PillTag tone="info">primeira visita</PillTag> : null}
        {c.temCuidado ? (
          <PillTag tone="warn" icon={<TriangleAlertIcon aria-hidden="true" />}>
            cuidado registrado
          </PillTag>
        ) : null}
        {c.faltasRecentes ? (
          <PillTag tone="warn">
            faltou {c.faltasRecentes} {plural(c.faltasRecentes, 'vez', 'vezes')} nos últimos 6 meses
          </PillTag>
        ) : null}
      </div>
      <div className="mt-4">
        <BotaoComecar me={me} id={item.id} jaChegou={item.jaChegou} rotulo={item.jaChegou ? 'Começar' : 'Chegou · começar'} />
      </div>
    </Tile>
  )
}

function CartaoEmAtendimento({ atendimento, agoraMin, onFechar }: { atendimento: BalcaoEmAtendimento; agoraMin: number; onFechar: (c: ClosingAppointment) => void }) {
  const [carregando, setCarregando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const previstoFim = paraMinutos(horaDe(atendimento.previstoFim))
  const restam = previstoFim - agoraMin

  // Fechar comanda: o fluxo de fechamento (UI-05) continua o existente; aqui só buscamos a comanda e o abrimos.
  const abrirFechamento = async () => {
    setCarregando(true)
    setErro(null)
    try {
      const comanda = await requestJson(
        `/api/atendimentos/${encodeURIComponent(atendimento.agendamentoId)}/fechamento`,
        (e) => e as { id: string; client: string; service: string; serviceId: string; price: number; additions: string[] },
        { cache: 'no-store' },
      )
      onFechar({ id: comanda.id, client: comanda.client, service: comanda.service, serviceId: comanda.serviceId, price: comanda.price, additions: comanda.additions })
    } catch (e) {
      setErro(e instanceof HttpError && e.kind === 'network' ? 'Sem conexão. Tente de novo.' : 'Não foi possível abrir a comanda agora. Tente de novo.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <Tile as="section" aria-label="Em atendimento" data-slot="pro-em-atendimento" className="p-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
          <ScissorsIcon className="size-4" aria-hidden="true" />
          Em atendimento
        </span>
        <PillTag tone="info">{restam > 0 ? `termina em ${duracaoCurta(restam)}` : 'no horário de terminar'}</PillTag>
      </div>
      <div className="mt-4 flex items-center gap-3.5">
        <Avatar nome={atendimento.cliente.nome} tamanho={52} />
        <div className="min-w-0">
          <b className="block truncate text-[19px] font-semibold text-ink">{atendimento.cliente.nome}</b>
          <span className="block text-[13px] text-ink-2">
            {atendimento.servico.nome} · previsto até {hm(previstoFim)}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => void abrirFechamento()}
        disabled={carregando}
        aria-busy={carregando}
        className={cn('mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action px-5 text-[15px] font-semibold text-white disabled:opacity-60', focusRing)}
      >
        {carregando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ReceiptTextIcon className="size-4" aria-hidden="true" />}
        Fechar comanda
      </button>
      {erro ? (
        <p role="alert" className="mt-2 text-[12.5px] text-red">
          {erro}
        </p>
      ) : null}
    </Tile>
  )
}

function Acao({ icone, rotulo, onClick, href }: { icone: React.ReactNode; rotulo: string; onClick?: () => void; href?: string }) {
  const classe = cn('flex min-h-[92px] flex-col items-start justify-between rounded-tile bg-tile/90 p-3.5 text-left shadow-lift ring-1 ring-inset ring-ink/7 [&_svg]:size-[18px]', focusRing)
  const conteudo = (
    <>
      <span className="grid size-9 place-items-center rounded-full bg-purple-50 text-purple-d">{icone}</span>
      <b className="text-[13.5px] leading-tight font-semibold text-ink">{rotulo}</b>
    </>
  )
  return href ? (
    <Link href={href} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={classe}>
      {conteudo}
    </button>
  )
}

function AgendaDoDia({ me, data }: { me: ShellMe; data: string }) {
  const dia = useDiaDaProfissional(me.salonId, data)
  return (
    <section aria-label="Agenda de hoje" className="mt-6">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <h2 className="text-[15px] font-semibold text-ink">Agenda de hoje</h2>
        <Link href="/profissional/agenda" className={cn('rounded text-[13px] font-semibold text-purple-d', focusRing)}>
          Ver agenda
        </Link>
      </div>
      <ReadStateView state={dia.estado} onRetry={() => void dia.consulta.refetch()} errorTitle="Não foi possível carregar sua agenda" rows={3}>
        {(d) => {
          const lista = d.agendamentos.filter((a) => situacaoDe(a.status) !== 'bloqueado').sort((a, b) => a.horario.localeCompare(b.horario))
          if (lista.length === 0) return <p className="rounded-tile bg-tile/90 p-4 text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Nenhum atendimento hoje.</p>
          return (
            <ul className="overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
              {lista.map((a) => {
                const apagada = ['cancelado', 'nao_compareceu'].includes(a.status)
                return (
                  <li key={a.id} className="flex items-center gap-3 border-t border-hair px-4 py-3 first:border-t-0">
                    <span className="w-12 text-[13px] font-semibold tabular-nums text-ink">{a.horario}</span>
                    <span className={cn('min-w-0 flex-1 truncate text-[14px] text-ink', apagada && 'line-through opacity-55')}>
                      {a.cliente} <span className="text-ink-2">· {a.servico}</span>
                    </span>
                    {a.status === 'finalizado' ? <PillTag tone="ok">fechado</PillTag> : a.status === 'em_atendimento' ? <PillTag tone="info">agora</PillTag> : a.status === 'nao_compareceu' ? <PillTag tone="warn">não veio</PillTag> : null}
                  </li>
                )
              })}
            </ul>
          )
        }}
      </ReadStateView>
    </section>
  )
}

function Conteudo({ me, balcao }: { me: ShellMe; balcao: Balcao }) {
  const atualizado = useAtualizadoHa()
  const sessao = useSessaoDaAgenda()
  const [marcar, setMarcar] = React.useState<PedidoDeMarcar | null>(null)
  const [bloquear, setBloquear] = React.useState(false)
  const agoraMin = minutosAgora(balcao)
  const profissionalId = sessao.data?.profissionalId ?? null
  const eu = profissionalId ? [{ id: profissionalId, nome: me.nome }] : []
  const emAtendimento = balcao.emAtendimento[0]
  const queryClient = useQueryClient()
  const [fechando, setFechando] = React.useState<ClosingAppointment | null>(null)
  const [fechamentoAberto, setFechamentoAberto] = React.useState(false)
  const [revisao, setRevisao] = React.useState(0)
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const abrirFechamento = (c: ClosingAppointment) => { setFechando(c); setFechamentoAberto(true) }

  return (
    <>
      <header className="flex items-center gap-3 pt-1 pb-4">
        <Avatar nome={me.nome} tamanho={48} />
        <div className="min-w-0">
          <div className="text-[12.5px] text-ink-2">
            {dataCurta(balcao.data)}
            {atualizado ? ` · ${atualizado}` : ''}
          </div>
          <h1 className="truncate text-[24px] font-semibold tracking-[-0.025em] text-ink">
            {saudacao(balcao)}, {primeiroNome(me.nome)}
          </h1>
        </div>
      </header>
      <div className="flex flex-col gap-4">
        {emAtendimento ? <CartaoEmAtendimento atendimento={emAtendimento} agoraMin={agoraMin} onFechar={abrirFechamento} /> : <CartaoDaProxima me={me} balcao={balcao} agoraMin={agoraMin} />}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Acao icone={<CalendarPlusIcon aria-hidden="true" />} rotulo="Marcar horário" onClick={() => setMarcar({ profissionalId, data: balcao.data, hora: null })} />
        <Acao icone={<LockIcon aria-hidden="true" />} rotulo="Bloquear horário" onClick={() => setBloquear(true)} />
      </div>
      <AgendaDoDia me={me} data={balcao.data} />
      <ClosingRecoveryPanel scope={scope} revision={revisao} onResume={abrirFechamento} />
      {fechando && sessao.data ? (
        <ClosingFlow
          key={`${scope.salonId}:${scope.userId}:${fechando.id}`}
          appointment={fechando}
          actor={{ role: 'profissional', profissionalId: sessao.data.profissionalId }}
          scope={scope}
          open={fechamentoAberto}
          onOpenChange={setFechamentoAberto}
          onConfirmed={async () => {
            setRevisao((r) => r + 1)
            await Promise.all([queryClient.invalidateQueries({ queryKey: qk.agenda.todas(me.salonId) }), queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) })])
          }}
        />
      ) : null}
      <PainelMarcar open={marcar !== null} onClose={() => setMarcar(null)} me={me} profissionais={eu} pedido={marcar} hoje={balcao.data} agoraMin={agoraMin} modo="sheet" />
      <BloquearHorario open={bloquear} onClose={() => setBloquear(false)} me={me} profissionalId={profissionalId} balcao={balcao} agoraMin={agoraMin} />
    </>
  )
}

function InicioDaProfissional({ me }: { me: ShellMe }) {
  const { consulta, estado } = useBalcao(me.salonId, null)
  return (
    <main data-slot="pro-inicio" className="mx-auto flex w-full max-w-md flex-col px-4 pt-3 pb-32">
      <ReadStateView state={estado} onRetry={() => void consulta.refetch()} errorTitle="Não foi possível carregar o seu dia" errorDescription="Nada foi apagado. Confira a internet e tente de novo." rows={5}>
        {(balcao) => <Conteudo me={me} balcao={balcao} />}
      </ReadStateView>
    </main>
  )
}

/** Início da profissional (lab `pro-01`, `pro-03`): a seguir com Chegou · começar, em atendimento com Fechar comanda, ações e agenda do dia. */
export function InicioProfissionalPage() {
  const sessao = useShellMe()
  return (
    <ReadStateView state={toReadState(sessao)} onRetry={() => void sessao.refetch()} errorTitle="Não foi possível abrir o início" rows={3} className="mx-auto mt-10 max-w-md">
      {(me) => <InicioDaProfissional me={me} />}
    </ReadStateView>
  )
}
