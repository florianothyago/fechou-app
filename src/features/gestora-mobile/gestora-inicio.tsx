'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BellIcon,
  CalendarDaysIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
  WalletIcon,
  ZapIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, ReadStateView, Segmented, SectionHeader, Tile, formatBRL, splitMoney } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { BotaoComando } from '@/features/inicio/comandos-agenda'
import type { Hoje } from '@/features/inicio/hoje-contract'
import {
  chegadas,
  dataCurta,
  duracaoTexto,
  equipeDoDia,
  horaDe,
  minutosAgora,
  minutosDoDia,
  plural,
  primeiroNome,
  proximasComFalta,
  saudacao,
  type MembroEquipe,
} from '@/features/inicio/hoje-model'
import { useHoje } from '@/features/inicio/use-hoje'
import type { ShellMe } from '@/features/shell/shell-session'
import { useAtualizadoHa } from '@/features/shared/live'
import { cn } from '@/lib/utils'
import { AvisoComputador } from './aviso-computador'

type Filtro = 'pend' | 'team' | 'next'

interface Pendencia {
  id: string
  titulo: string
  sub: string
  /** `espera`: dá para começar o atendimento daqui. `falta`: só aviso (a ação fica na ficha, no computador). */
  tipo: 'espera' | 'falta'
  agendamentoId: string
  cliente: string
  profissional: string
}

function pendenciasDe(hoje: Hoje): Pendencia[] {
  const esperando = hoje.naEspera.map<Pendencia>((e) => ({
    id: `espera-${e.agendamentoId}`,
    titulo: `${primeiroNome(e.cliente.nome)} está na espera`,
    sub: `${e.esperaMin < 1 ? 'chegou agora' : `há ${e.esperaMin} min`} · ${primeiroNome(e.profissional.nome)} · ${horaDe(e.horario)}`,
    tipo: 'espera',
    agendamentoId: e.agendamentoId,
    cliente: e.cliente.nome,
    profissional: e.profissional.nome,
  }))
  const jaListadas = new Set(hoje.naEspera.map((e) => e.agendamentoId))
  const faltas = proximasComFalta(hoje)
    .filter((p) => !jaListadas.has(p.agendamentoId))
    .map<Pendencia>((p) => ({
      id: `falta-${p.agendamentoId}`,
      titulo: `${primeiroNome(p.cliente.nome)} com faltas recentes`,
      sub: `${p.cliente.faltasRecentes} ${plural(p.cliente.faltasRecentes, 'falta', 'faltas')} · ${horaDe(p.horario)} com ${primeiroNome(p.profissional.nome)} · confirme a presença`,
      tipo: 'falta',
      agendamentoId: p.agendamentoId,
      cliente: p.cliente.nome,
      profissional: p.profissional.nome,
    }))
  return [...esperando, ...faltas]
}

const caixaTile =
  'relative flex min-h-[158px] flex-col overflow-hidden rounded-tile p-4 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none'

function Circulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('grid size-10 place-items-center rounded-full border border-ink/14 bg-white/55 text-ink-2 [&_svg]:size-[18px]', className)}>
      {children}
    </span>
  )
}

function Indicadores({ hoje, equipe, pendencias, onFiltro }: { hoje: Hoje; equipe: MembroEquipe[]; pendencias: Pendencia[]; onFiltro: (f: Filtro) => void }) {
  const { chegaram, esperadas } = chegadas(hoje)
  const concluidos = Math.min(hoje.resumo.concluidos, esperadas)
  const atendendo = equipe.filter((m) => m.estado === 'atendendo').length
  const livres = equipe.filter((m) => m.estado === 'livre').length
  const maisAntiga = hoje.naEspera.reduce((max, e) => Math.max(max, e.esperaMin), 0)
  const segmentos = Math.min(esperadas, 20)
  const preenchidos = esperadas ? Math.round((concluidos / esperadas) * segmentos) : 0
  const temPendencia = pendencias.length > 0

  return (
    <div data-slot="gm-indicadores" className="grid grid-cols-2 gap-2.5">
      <button type="button" onClick={() => onFiltro('pend')} className={cn(caixaTile, 'bg-tile/90', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <ClockIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto text-[40px] leading-none font-light tracking-[-0.04em] tabular-nums text-ink">{hoje.naEspera.length}</div>
        <div className="mt-1.5 text-[14px] font-medium text-ink">Na espera</div>
        <div className="text-[12px] text-ink-2">
          {hoje.naEspera.length ? `a mais antiga há ${maisAntiga} min` : `${chegaram} de ${esperadas} já chegaram`}
        </div>
      </button>

      <Link href="/agenda" className={cn(caixaTile, 'bg-tile/90', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <CalendarDaysIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto text-[34px] leading-none font-light tracking-[-0.04em] tabular-nums text-ink">
          {concluidos}
          <span className="text-[16px] font-normal text-ink/50"> de {esperadas}</span>
        </div>
        <div className="mt-1.5 text-[14px] font-medium text-ink">Atendimentos fechados</div>
        <div aria-hidden="true" className="mt-2.5 flex gap-[3px]">
          {Array.from({ length: segmentos }, (_, i) => (
            <i key={i} className={cn('h-1 flex-1 rounded-full', i < preenchidos ? 'bg-purple' : 'bg-ink/10')} />
          ))}
        </div>
      </Link>

      <button type="button" onClick={() => onFiltro('team')} className={cn(caixaTile, 'bg-tile/90', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <UsersIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto flex -space-x-2" aria-hidden="true">
          {equipe.slice(0, 4).map((m) => (
            <span key={m.id} className="relative rounded-full ring-2 ring-tile">
              <Avatar nome={m.nome} tamanho={34} />
              <em className={cn('absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-tile', m.estado === 'atendendo' ? 'bg-coral' : m.estado === 'folga' ? 'bg-ink/25' : 'bg-green')} />
            </span>
          ))}
        </div>
        <div className="mt-2 text-[14px] font-medium text-ink">Equipe agora</div>
        <div className="text-[12px] text-ink-2">
          {atendendo} atendendo · {livres} {plural(livres, 'livre', 'livres')}
        </div>
      </button>

      {temPendencia ? (
        <button type="button" onClick={() => onFiltro('pend')} className={cn(caixaTile, 'glass-accent text-white shadow-lift ring-1 ring-white/20', focusRing)}>
          <div className="flex w-full items-start justify-between">
            <span className="grid size-10 place-items-center rounded-full border border-white/40 bg-white/20 text-white [&_svg]:size-[18px]">
              <ZapIcon aria-hidden="true" />
            </span>
            <ArrowUpRightIcon className="size-[18px] text-white/80" aria-hidden="true" />
          </div>
          <div className="mt-auto text-[40px] leading-none font-light tracking-[-0.04em] tabular-nums text-white">{pendencias.length}</div>
          <div className="mt-1.5 text-[14px] font-medium text-white">Precisa de você</div>
          <div className="text-[12px] text-white/80">toque para resolver</div>
        </button>
      ) : (
        <div className={cn(caixaTile, 'bg-tile/90')}>
          <div className="flex w-full items-start justify-between">
            <Circulo className="border-green/35 text-green">
              <CheckIcon aria-hidden="true" strokeWidth={2.2} />
            </Circulo>
          </div>
          <div className="mt-auto text-[22px] leading-none font-normal tracking-[-0.02em] text-ink">Tudo em dia</div>
          <div className="mt-1.5 text-[12px] text-ink-2">Nenhuma pendência</div>
        </div>
      )}
    </div>
  )
}

const linha = 'flex items-center gap-3 border-t border-hair px-4 py-3.5 first:border-t-0'

function ListaPendencias({ pendencias, scope }: { pendencias: Pendencia[]; scope: { salonId: string; userId: string } }) {
  if (pendencias.length === 0) {
    return (
      <div data-slot="gm-vazio" className="flex flex-col items-center gap-1.5 rounded-tile bg-tile/90 px-6 py-8 text-center shadow-lift ring-1 ring-inset ring-ink/7">
        <span className="mb-1 grid size-10 place-items-center rounded-full border border-green/35 text-green">
          <CheckIcon className="size-[18px]" aria-hidden="true" strokeWidth={2.2} />
        </span>
        <b className="text-[15px] font-semibold text-ink">Tudo em dia</b>
        <span className="text-[13px] text-ink-2">Nenhuma pendência no salão. Bom trabalho!</span>
      </div>
    )
  }
  return (
    <Tile className="p-0">
      <ul>
        {pendencias.map((p) => (
          <li key={p.id} className={linha}>
            <span
              className={cn(
                'grid size-10 shrink-0 place-items-center rounded-[14px]',
                p.tipo === 'espera' ? 'bg-coral-50 text-coral-d' : 'bg-amber-50 text-amber'
              )}
            >
              {p.tipo === 'espera' ? <ClockIcon className="size-[18px]" aria-hidden="true" /> : <AlertTriangleIcon className="size-[18px]" aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[14px] leading-snug font-semibold text-ink">{p.titulo}</b>
              <span className="block text-[12.5px] text-ink-2">{p.sub}</span>
            </div>
            {p.tipo === 'espera' ? (
              <BotaoComando
                acao="iniciar"
                agendamentoId={p.agendamentoId}
                scope={scope}
                rotulo="Começar"
                rotuloAcessivel={`Começar atendimento de ${p.cliente}`}
                className="rounded-full bg-purple px-4 py-1.5 text-[13px] font-medium text-white shadow-xs hover:bg-purple-d"
                aoConfirmar={() => toast(`${primeiroNome(p.cliente)} em atendimento com ${primeiroNome(p.profissional)}`)}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </Tile>
  )
}

function ListaEquipe({ equipe }: { equipe: MembroEquipe[] }) {
  if (equipe.length === 0) {
    return <Tile className="text-[13.5px] text-ink-2">Ninguém com horário hoje.</Tile>
  }
  return (
    <Tile className="p-0">
      <ul>
        {equipe.map((m) => (
          <li key={m.id} className={linha}>
            <Avatar nome={m.nome} tamanho={40} />
            <div className="min-w-0 flex-1">
              <b className="block text-[14px] font-semibold text-ink">{m.nome}</b>
              <span className="block text-[12.5px] text-ink-2">{m.texto}</span>
            </div>
            {m.estado === 'atendendo' ? (
              <PillTag tone="info">Em atendimento</PillTag>
            ) : m.estado === 'folga' ? (
              <PillTag>Folga</PillTag>
            ) : (
              <PillTag tone="ok" icon={<CheckIcon aria-hidden="true" />}>Livre</PillTag>
            )}
          </li>
        ))}
      </ul>
    </Tile>
  )
}

function ListaProximos({ hoje }: { hoje: Hoje }) {
  const agora = minutosAgora(hoje)
  const esperando = new Set(hoje.naEspera.map((e) => e.agendamentoId))
  const lista = [...hoje.proximas]
    .filter((p) => !esperando.has(p.agendamentoId))
    .sort((a, b) => a.horario.localeCompare(b.horario))
    .slice(0, 4)
  if (lista.length === 0) return <Tile className="text-[13.5px] text-ink-2">Ninguém mais chega hoje.</Tile>
  return (
    <Tile className="p-0">
      <ul>
        {lista.map((p) => {
          const em = minutosDoDia(p.horario) - agora
          return (
            <li key={p.agendamentoId} className={linha}>
              <div className="w-11 shrink-0 text-center">
                <b className="block text-[15px] tabular-nums text-ink">{horaDe(p.horario)}</b>
                <span className="block text-[11px] text-ink-2">{em > 0 && em < 60 ? `em ${em} min` : ''}</span>
              </div>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-semibold text-ink">{p.cliente.nome}</b>
                <span className="block truncate text-[12.5px] text-ink-2">
                  {p.servico.nome} · {primeiroNome(p.profissional.nome)}
                </span>
              </div>
              <ChevronRightIcon className="size-[18px] shrink-0 text-ink-3" aria-hidden="true" />
            </li>
          )
        })}
      </ul>
    </Tile>
  )
}

function Sugestao({ hoje }: { hoje: Hoje }) {
  const proxima = hoje.lacunas[0]
  if (!proxima) return null
  const agora = minutosAgora(hoje)
  const agoraLivre = minutosDoDia(proxima.inicio) <= agora
  return (
    <div className="mt-4">
      <SectionHeader title="Sugestões" hint="calculadas da agenda" />
      <Tile as="article" aria-label="Horário livre" className="mt-1 bg-purple-50 shadow-none ring-0">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-purple-d">
          <SparklesIcon className="size-[14px]" aria-hidden="true" />
          {agoraLivre ? 'Horário livre agora' : 'Próximo horário livre'}
        </span>
        <b className="mt-1.5 block text-[16px] font-semibold text-ink">
          {primeiroNome(proxima.profissional.nome)} livre {agoraLivre ? `até ${horaDe(proxima.fim)}` : `${horaDe(proxima.inicio)}–${horaDe(proxima.fim)}`}
        </b>
        <span className="mt-0.5 block text-[12.5px] text-ink-2">{duracaoTexto(proxima.minutos)} livres</span>
      </Tile>
    </div>
  )
}

function Conteudo({ hoje, me }: { hoje: Hoje; me: ShellMe }) {
  const [filtro, setFiltro] = React.useState<Filtro>('pend')
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const equipe = React.useMemo(() => equipeDoDia(hoje), [hoje])
  const pendencias = React.useMemo(() => pendenciasDe(hoje), [hoje])
  const proximos = hoje.proximas.filter((p) => !hoje.naEspera.some((e) => e.agendamentoId === p.agendamentoId)).slice(0, 4).length
  const listaRef = React.useRef<HTMLDivElement>(null)
  const escolher = (f: Filtro) => {
    setFiltro(f)
    listaRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <Indicadores hoje={hoje} equipe={equipe} pendencias={pendencias} onFiltro={escolher} />
      <AvisoComputador titulo="Marcar e bloquear horário ficam no computador" className="mt-3.5">
        Por aqui você acompanha o dia, começa atendimentos e vê a agenda.
      </AvisoComputador>
      <div ref={listaRef} className="mt-4 scroll-mt-4">
        <Segmented<Filtro>
          label="Visão do dia"
          value={filtro}
          onChange={setFiltro}
          options={[
            { id: 'pend', label: 'Pendências', count: pendencias.length },
            { id: 'team', label: 'Equipe', count: equipe.length },
            { id: 'next', label: 'Próximos', count: proximos },
          ]}
        />
        <div className="mt-3">
          {filtro === 'pend' ? <ListaPendencias pendencias={pendencias} scope={scope} /> : filtro === 'team' ? <ListaEquipe equipe={equipe} /> : <ListaProximos hoje={hoje} />}
        </div>
      </div>
      <Sugestao hoje={hoje} />
    </>
  )
}

/**
 * Início da gestora no celular (lab `gm-01`). Mesma leitura do Início do computador (`GET /api/agenda/hoje`).
 * Ações que só existem no computador aparecem como aviso, nunca como botão.
 */
export function GestoraInicio({ me }: { me: ShellMe }) {
  const { consulta, estado } = useHoje(me.salonId)
  const atualizado = useAtualizadoHa()
  const hoje = 'value' in estado ? estado.value : null
  return (
    <main data-slot="gestora-inicio" data-papel={me.papel} className="mx-auto flex w-full max-w-md flex-col px-4 pt-2 pb-32">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar nome={me.nome} tamanho={46} />
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] text-ink-2">
              {hoje ? dataCurta(hoje.data) : null}
              {hoje && atualizado ? ' · ' : null}
              {atualizado}
            </div>
            <h1 className="truncate text-[24px] leading-tight font-semibold tracking-[-0.025em] text-ink">
              {hoje ? saudacao(hoje) : 'Olá'}, {primeiroNome(me.nome)}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => toast('Avisos')}
            aria-label="Avisos"
            className="relative grid size-10 place-items-center rounded-full border border-ink/10 bg-white/70 text-ink-2 shadow-xs transition-transform active:scale-95"
          >
            <BellIcon className="size-[19px]" aria-hidden="true" />
            <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-coral ring-2 ring-white" />
          </button>
          <Link
            href="/configuracoes"
            aria-label="Configurações"
            className="grid size-10 place-items-center rounded-full border border-ink/10 bg-white/70 text-ink-2 shadow-xs transition-transform active:scale-95"
          >
            <SettingsIcon className="size-[19px]" aria-hidden="true" />
          </Link>
        </div>
      </header>
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar o dia"
        errorDescription="Nada foi apagado. Confira a internet e tente de novo."
        rows={4}
      >
        {(valor) => <Conteudo hoje={valor} me={me} />}
      </ReadStateView>
    </main>
  )
}

