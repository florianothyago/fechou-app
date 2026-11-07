'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpRightIcon, BellIcon, CalendarPlusIcon, CheckIcon, ClockIcon, LockIcon, Loader2Icon, MessageCircleIcon, QuoteIcon, ReceiptTextIcon, ScissorsIcon, Share2Icon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'

import { formatBRL, PillTag, ReadStateView, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { Balcao, BalcaoEmAtendimento, BalcaoNaEspera, BalcaoProxima } from '@/features/agenda/agenda-contract'
import { duracaoCurta, hm, paraMinutos, situacaoDe } from '@/features/agenda/agenda-model'
import { PainelMarcar, type PedidoDeMarcar } from '@/features/agenda/painel-marcar'
import { useBalcao, useDiaDaProfissional, useSessaoDaAgenda } from '@/features/agenda/use-agenda-dados'
import { ClosingFlow } from '@/features/closing/closing-flow'
import { decodeClosingRecoveryAppointment, type ClosingAppointment } from '@/features/closing/closing-contract'
import { ClosingRecoveryPanel } from '@/features/closing/closing-recovery-panel'
import { Avatar } from '@/features/inicio/avatar'
import { dataCurta, horaDe, horaDoInstante, minutosAgora, plural, primeiroNome, saudacao } from '@/features/inicio/hoje-model'
import { HttpError, requestJson } from '@/features/shared/http/request-json'
import { qk, toReadState } from '@/features/shared/query'
import { useAtualizadoHa } from '@/features/shared/live'
import { NotificacoesEmFolha } from '@/features/shell/notification-bell'
import { useShellMe, type ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import { BloquearHorario } from './bloquear-horario'
import { explicarRecusaDeComecar, useChegouComecar } from './comandos-profissional'
import { useGanhos } from './ganhos-contract'

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  )
}

function ProHero({
  estadoGanhos,
  onRetryGanhos,
  concluidos,
  total,
}: {
  estadoGanhos: ReturnType<typeof useGanhos>['estado']
  onRetryGanhos: () => void
  concluidos: number
  total: number
}) {
  const ganhos = estadoGanhos.status === 'ready' || estadoGanhos.status === 'stale' ? estadoGanhos.value : null
  const partes = ganhos
    ? ganhos.total.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(',')
    : null
  const inteiro = partes?.[0] ?? '0'
  const centavos = partes?.[1] || '00'

  return (
    <div
      className="relative overflow-hidden rounded-[26px] p-4 text-white shadow-lift"
      style={{
        background: 'linear-gradient(135deg, #8C73D6 0%, #A68BE0 50%, #B9A6EC 100%)',
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[13.5px] font-medium opacity-95">Seus ganhos hoje</span>
        <Link
          href="/profissional/ganhos"
          className="grid size-7 place-items-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
          aria-label="Abrir ganhos"
        >
          <ArrowUpRightIcon className="size-4" />
        </Link>
      </div>

      {ganhos ? (
        <div className="mt-2.5 flex items-baseline gap-1">
          <span className="text-[22px] font-medium opacity-80">R$</span>
          <span className="text-[42px] font-light tracking-[-0.03em] tabular-nums leading-none">
            {inteiro}
          </span>
          <span className="text-[24px] font-light opacity-75 tabular-nums leading-none">
            ,{centavos}
          </span>
        </div>
      ) : estadoGanhos.status === 'error' ? (
        <div role="alert" className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px] text-white/95">
          <span>Não foi possível carregar seus ganhos hoje.</span>
          <button
            type="button"
            onClick={onRetryGanhos}
            className="rounded-full bg-white/20 px-3 py-1 text-[12px] font-semibold text-white hover:bg-white/30"
          >
            Tentar de novo
          </button>
        </div>
      ) : (
        <p role="status" aria-busy="true" className="mt-2.5 text-[14px] text-white/90">
          Carregando ganhos de hoje…
        </p>
      )}

      {/* Barra de progresso segmentada */}
      {total > 0 ? (
        <div className="mt-3.5 flex gap-1.5" aria-label={`${concluidos} de ${total} atendimentos`}>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-all',
                i < concluidos ? 'bg-white' : 'bg-white/25',
              )}
            />
          ))}
        </div>
      ) : null}

      {/* Pílulas de resumo */}
      <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-medium">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 backdrop-blur-sm ring-1 ring-inset ring-white/30">
          {concluidos} de {total} atendimentos
        </span>
      </div>
    </div>
  )
}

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
        className={cn(
          'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-purple px-5 text-[15px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(144,122,214,0.8)] transition-all hover:bg-purple-d disabled:opacity-60',
          focusRing,
        )}
      >
        {enviando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CheckIcon className="size-4" strokeWidth={2.4} aria-hidden="true" />}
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
    ? { id: espera.agendamentoId, cliente: espera.cliente, servico: espera.servico.nome, horario: espera.horario, duracao: null as number | null, jaChegou: true, observacoes: espera.observacoes ?? null }
    : proxima
      ? { id: proxima.agendamentoId, cliente: proxima.cliente, servico: proxima.servico.nome, horario: proxima.horario, duracao: proxima.duracaoMin as number | null, jaChegou: false, observacoes: proxima.observacoes ?? null }
      : null

  if (!item) {
    return (
      <Tile as="section" aria-label="A seguir" className="p-4">
        <b className="text-[15px] font-semibold text-ink">Nada a seguir hoje</b>
        <p className="mt-1 text-[13.5px] text-ink-2">Sua agenda de hoje está livre. Marque um horário ou aproveite a folga.</p>
      </Tile>
    )
  }
  const inicio = paraMinutos(horaDe(item.horario))
  const faltam = inicio - agoraMin
  const quando = item.jaChegou ? 'já chegou' : faltam > 0 ? `em ${duracaoCurta(faltam)}` : faltam === 0 ? 'agora' : `atrasada ${duracaoCurta(-faltam)}`
  const c = item.cliente
  const observacaoTexto = item.observacoes?.trim() || null
  const telefoneDigitos = c.telefone?.replace(/\D/g, '') || ''
  return (
    <Tile as="section" aria-label="A seguir" data-slot="pro-proxima" className="p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
          <ClockIcon className="size-4" aria-hidden="true" />
          A seguir
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE8E8] px-2.5 py-0.5 text-[12px] font-semibold text-[#D64545]">
          <span className="size-1.5 rounded-full bg-[#D64545]" />
          {quando}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <Avatar nome={c.nome} tamanho={48} />
        <div className="min-w-0">
          <b className="block truncate text-[18px] font-bold tracking-[-0.01em] text-ink">{c.nome}</b>
          <span className="block text-[12.5px] text-ink-2">
            {horaDe(item.horario)}
            {item.duracao ? ` – ${hm(inicio + item.duracao)}` : ''}
            {c.primeiraVisita ? ' · 1ª visita' : ''}
          </span>
        </div>
      </div>

      {/* Lista de itens do atendimento */}
      <div className="mt-3 divide-y divide-hair">
        {item.servico.split('+').map((s, idx) => (
          <div key={idx} className="flex justify-between py-1.5 text-[13.5px] text-ink">
            <span>{s.trim()}</span>
          </div>
        ))}
      </div>

      {/* Observação do agendamento, somente quando presente */}
      {observacaoTexto ? (
        <div className="mt-2.5 flex items-start gap-2 rounded-[14px] bg-tile-2/70 p-2.5 text-[12.5px] leading-snug text-ink-2">
          <QuoteIcon className="size-3.5 shrink-0 text-purple mt-0.5" />
          <span>{observacaoTexto}</span>
        </div>
      ) : null}

      {/* Cuidado e faltas recentes */}
      {c.temCuidado || c.faltasRecentes ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {c.temCuidado ? (
            <div className="flex items-center gap-2 rounded-[14px] bg-[#FEF6EC] px-3 py-1.5 text-[12px] text-[#A25F0B]">
              <TriangleAlertIcon className="size-3.5 shrink-0 text-[#C47D14]" />
              <span><b>Cuidado:</b> cuidado registrado na ficha</span>
            </div>
          ) : null}
          {c.faltasRecentes ? (
            <div className="flex items-center gap-2 rounded-[14px] bg-amber-50 px-3 py-1.5 text-[12px] text-[#7A5310]">
              <span>faltou {c.faltasRecentes} {plural(c.faltasRecentes, 'vez', 'vezes')} nos últimos 6 meses</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Botões de ação */}
      <div className="mt-3.5 flex items-center gap-2.5">
        {telefoneDigitos ? (
          <a
            href={`https://wa.me/55${telefoneDigitos}`}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF7EE] text-[#1E7E34] transition-transform active:scale-95"
            aria-label="WhatsApp"
          >
            <WhatsAppIcon className="size-5" />
          </a>
        ) : null}
        <div className="flex-1">
          <BotaoComecar me={me} id={item.id} jaChegou={item.jaChegou} rotulo={item.jaChegou ? 'Começar' : 'Chegou · começar'} />
        </div>
      </div>
    </Tile>
  )
}

function CartaoEmAtendimento({
  atendimento,
  timeZone,
  agoraMin,
  onFechar,
}: {
  atendimento: BalcaoEmAtendimento
  timeZone: string | null
  agoraMin: number
  onFechar: (c: ClosingAppointment) => void
}) {
  const [carregando, setCarregando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const inicioTexto = horaDoInstante(atendimento.iniciadoEm, timeZone)
  const fimTexto = horaDe(atendimento.previstoFim)
  const inicioMin = paraMinutos(inicioTexto)
  const previstoFim = paraMinutos(fimTexto)
  const duracaoTotal = Math.max(1, previstoFim - inicioMin)
  const progressoPct = Math.min(100, Math.max(3, Math.round(((agoraMin - inicioMin) / duracaoTotal) * 100)))
  const telefoneDigitos = atendimento.cliente.telefone?.replace(/\D/g, '') || ''

  const abrirFechamento = async () => {
    setCarregando(true)
    setErro(null)
    try {
      const comanda = await requestJson(
        `/api/atendimentos/${encodeURIComponent(atendimento.agendamentoId)}/fechamento`,
        decodeClosingRecoveryAppointment,
        { cache: 'no-store' },
      )
      onFechar({
        id: comanda.id, client: comanda.client, service: comanda.service, serviceId: comanda.serviceId, price: comanda.price,
        additions: comanda.additions, itens: comanda.itens, clienteId: atendimento.cliente.id, professional: atendimento.profissional,
      })
    } catch (e) {
      setErro(e instanceof HttpError && e.kind === 'network' ? 'Sem conexão. Tente de novo.' : 'Não foi possível abrir a comanda agora. Tente de novo.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <Tile as="section" aria-label="Em atendimento" data-slot="pro-em-atendimento" className="p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
          <ScissorsIcon className="size-4" aria-hidden="true" />
          Em atendimento
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0EDFA] px-2.5 py-0.5 text-[12px] font-semibold text-[#7A62C7]">
          <span className="size-1.5 rounded-full bg-[#7A62C7] animate-pulse" />
          agora
        </span>
      </div>

      <div className="mt-3.5 flex items-center gap-3">
        <Avatar nome={atendimento.cliente.nome} tamanho={48} />
        <div className="min-w-0">
          <b className="block truncate text-[18px] font-bold tracking-[-0.01em] text-ink">{atendimento.cliente.nome}</b>
          <span className="block text-[12.5px] text-ink-2">
            {atendimento.servico.nome}
          </span>
        </div>
      </div>

      {/* Linha de progresso do atendimento */}
      <div className="mt-3.5">
        <div className="h-1.5 rounded-full bg-tile-2 overflow-hidden">
          <div className="h-full min-w-1.5 rounded-full bg-purple" style={{ width: `${progressoPct}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[12px] text-ink-3">
          <span>{inicioTexto}</span>
          <span>termina ≈ {fimTexto}</span>
        </div>
      </div>

      {/* Alerta de impacto / status */}
      <div className="mt-3 flex items-start gap-2.5 rounded-[14px] bg-tile-2/80 p-3 text-[12.5px] leading-snug text-ink-2">
        <ClockIcon className="size-4 shrink-0 text-[#C47D14] mt-0.5" />
        <span>Em andamento. A gestora e a recepção veem que você está atendendo.</span>
      </div>

      {/* Botões de ação */}
      <div className="mt-3.5 flex items-center gap-2.5">
        {telefoneDigitos ? (
          <a
            href={`https://wa.me/55${telefoneDigitos}`}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF7EE] text-[#1E7E34] transition-transform active:scale-95"
            aria-label="WhatsApp"
          >
            <WhatsAppIcon className="size-5" />
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => void abrirFechamento()}
          disabled={carregando}
          aria-busy={carregando}
          className={cn(
            'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-[15px] font-semibold text-white shadow-[0_10px_22px_-8px_rgba(242,132,130,0.8)] transition-all hover:bg-action-coral-h disabled:opacity-60',
            focusRing,
          )}
        >
          {carregando ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ReceiptTextIcon className="size-4" aria-hidden="true" />}
          Fechar comanda
        </button>
      </div>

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
  const ganhosHoje = useGanhos(me.salonId, 'dia', balcao.data)
  const [marcar, setMarcar] = React.useState<PedidoDeMarcar | null>(null)
  const [bloquear, setBloquear] = React.useState(false)
  const [notificacoesAberta, setNotificacoesAberta] = React.useState(false)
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
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      <header className="flex items-center justify-between gap-3 pt-0 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 rounded-full p-[2px] bg-gradient-to-br from-purple to-coral">
            <Avatar nome={me.nome} tamanho={40} className="border-2 border-white" />
          </div>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-ink-2">
              <span className="shrink-0">{dataCurta(balcao.data)}</span>
              <span>·</span>
              <span className="size-1.5 shrink-0 rounded-full bg-[#2CB67D]" />
              <span className="truncate">{atualizado || 'Atualizado agora'}</span>
            </div>
            <h1 className="truncate text-[22px] font-bold tracking-[-0.02em] text-ink">
              {saudacao(balcao)}, {primeiroNome(me.nome)}
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setNotificacoesAberta(true)}
          className="relative grid size-10 shrink-0 place-items-center rounded-full bg-tile text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7 hover:bg-tile-2 transition-transform active:scale-95"
          aria-label="Notificações"
        >
          <BellIcon className="size-[19px]" />
          <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-action-coral ring-2 ring-white" />
        </button>
      </header>

      {/* Hero de ganhos hoje */}
      <ProHero
        estadoGanhos={ganhosHoje.estado}
        onRetryGanhos={() => void ganhosHoje.consulta.refetch()}
        concluidos={balcao.resumo.concluidos}
        total={balcao.resumo.total}
      />

      <div className="mt-4 flex flex-col gap-4">
        {emAtendimento ? <CartaoEmAtendimento atendimento={emAtendimento} timeZone={balcao.timeZone} agoraMin={agoraMin} onFechar={abrirFechamento} /> : <CartaoDaProxima me={me} balcao={balcao} agoraMin={agoraMin} />}
      </div>

      {/* Linha com as 3 ações rápidas do lab */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          data-slot="btn-marcar"
          onClick={() => setMarcar({ profissionalId, data: balcao.data, hora: null })}
          className="flex flex-col items-start gap-2.5 rounded-[20px] bg-tile p-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[0.98]"
        >
          <span className="grid size-[34px] place-items-center rounded-[12px] bg-purple-50 text-purple-d">
            <CalendarPlusIcon className="size-[17px]" />
          </span>
          <b className="text-[13px] font-semibold leading-tight text-ink">Marcar<br />horário</b>
        </button>
        <button
          type="button"
          data-slot="btn-bloquear"
          onClick={() => setBloquear(true)}
          className="flex flex-col items-start gap-2.5 rounded-[20px] bg-tile p-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[0.98]"
        >
          <span className="grid size-[34px] place-items-center rounded-[12px] bg-tile-2 text-ink-2">
            <LockIcon className="size-[17px]" />
          </span>
          <b className="text-[13px] font-semibold leading-tight text-ink">Bloquear<br />horário</b>
        </button>
        <button
          type="button"
          onClick={() => toast('Abriria o compartilhar com o seu link de reserva')}
          className="flex flex-col items-start gap-2.5 rounded-[20px] bg-tile p-3 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[0.98]"
        >
          <span className="grid size-[34px] place-items-center rounded-[12px] bg-tile-2 text-ink-2">
            <Share2Icon className="size-[17px]" />
          </span>
          <b className="text-[13px] font-semibold leading-tight text-ink">Divulgar<br />horário livre</b>
        </button>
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
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: qk.agenda.todas(me.salonId) }),
              queryClient.invalidateQueries({ queryKey: qk.inicio.todas(me.salonId) }),
              queryClient.invalidateQueries({ queryKey: qk.ganhos.todas(me.salonId) }),
            ])
          }}
        />
      ) : null}
      <PainelMarcar open={marcar !== null} onClose={() => setMarcar(null)} me={me} profissionais={eu} pedido={marcar} hoje={balcao.data} agoraMin={agoraMin} modo="sheet" />
      <BloquearHorario open={bloquear} onClose={() => setBloquear(false)} me={me} profissionalId={profissionalId} balcao={balcao} agoraMin={agoraMin} />
      <NotificacoesEmFolha salaoId={me.salonId} open={notificacoesAberta} onOpenChange={setNotificacoesAberta} />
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
