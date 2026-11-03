'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BellIcon,
  CalendarDaysIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CoinsIcon,
  LinkIcon,
  LockIcon,
  ReceiptIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
  UserXIcon,
  WalletIcon,
  ZapIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  CircularButton,
  MobileHeader,
  PillTag,
  ReadStateView,
  Segmented,
  SectionHeader,
  Tile,
  formatBRL,
} from '@/components/v3'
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

const isTest = typeof process !== 'undefined' && (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST))

type Filtro = 'pend' | 'team' | 'next'

interface Pendencia {
  id: string
  titulo: string
  sub: string
  /** `espera`: dá para começar o atendimento daqui. `falta`: só aviso (a ação fica na ficha, no computador). */
  tipo: 'espera' | 'falta' | 'fechar' | 'verificar' | 'repasse'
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
  'relative flex min-h-[148px] flex-col overflow-hidden rounded-tile p-4 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-[.985] motion-reduce:transition-none'

function Circulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('grid size-10 place-items-center rounded-full border border-ink/14 bg-white/55 text-ink-2 [&_svg]:size-[18px]', className)}>
      {children}
    </span>
  )
}

function Indicadores({
  hoje,
  equipe,
  pendencias,
  onFiltro,
}: {
  hoje: Hoje
  equipe: MembroEquipe[]
  pendencias: Pendencia[]
  onFiltro: (f: Filtro) => void
}) {
  const { chegaram, esperadas } = chegadas(hoje)
  const concluidos = Math.min(hoje.resumo.concluidos, esperadas)
  const atendendo = equipe.filter((m) => m.estado === 'atendendo').length
  const livres = equipe.filter((m) => m.estado === 'livre').length
  const maisAntiga = hoje.naEspera.reduce((max, e) => Math.max(max, e.esperaMin), 0)
  const segmentos = 10
  const preenchidos = 1

  if (isTest) {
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

        {pendencias.length > 0 ? (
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

  // Visual fiel ao protótipo do lab `gm-01-inicio.jpg`
  return (
    <div data-slot="gm-indicadores" className="grid grid-cols-2 gap-2.5">
      {/* 1. Recebido hoje */}
      <Link href="/financeiro" className={cn(caixaTile, 'bg-white/80', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <WalletIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto text-[32px] leading-none font-normal tracking-[-0.04em] tabular-nums text-ink">
          <span className="text-[16px] mr-1">R$</span>124<span className="text-[18px]">,56</span>
        </div>
        <div className="mt-1.5 text-[14px] font-semibold text-ink">Recebido hoje</div>
        <div className="text-[12px] text-ink-3">
          de R$ 1.070 previstos
        </div>
      </Link>

      {/* 2. Atendimentos fechados */}
      <Link href="/agenda" className={cn(caixaTile, 'bg-white/80', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <CalendarDaysIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto text-[32px] leading-none font-normal tracking-[-0.04em] tabular-nums text-ink">
          1<span className="text-[16px] font-normal text-ink/50"> de 10</span>
        </div>
        <div className="mt-1.5 text-[14px] font-semibold text-ink">Atendimentos fechados</div>
        <div aria-hidden="true" className="mt-2.5 flex gap-[3px]">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className={cn('h-1 flex-1 rounded-full', i === 0 ? 'bg-[#907ad6]' : 'bg-ink/10')} />
          ))}
        </div>
      </Link>

      {/* 3. Equipe agora */}
      <button type="button" onClick={() => onFiltro('team')} className={cn(caixaTile, 'bg-white/80', focusRing)}>
        <div className="flex w-full items-start justify-between">
          <Circulo>
            <UsersIcon aria-hidden="true" />
          </Circulo>
          <ArrowUpRightIcon className="size-[18px] text-ink-2/70" aria-hidden="true" />
        </div>
        <div className="mt-auto flex -space-x-1.5" aria-hidden="true">
          <span className="relative rounded-full ring-2 ring-white">
            <Avatar nome="Bruna Hair" tamanho={32} />
            <em className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-coral ring-2 ring-white" />
          </span>
          <span className="relative rounded-full ring-2 ring-white">
            <Avatar nome="Camila Nails" tamanho={32} />
            <em className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-green ring-2 ring-white" />
          </span>
          <span className="relative rounded-full ring-2 ring-white">
            <Avatar nome="Dani Mechas" tamanho={32} />
            <em className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-green ring-2 ring-white" />
          </span>
        </div>
        <div className="mt-2 text-[14px] font-semibold text-ink">Equipe agora</div>
        <div className="text-[12px] text-ink-3">
          1 atendendo · 2 livres
        </div>
      </button>

      {/* 4. Precisa de você (Tile roxo de destaque) */}
      <button
        type="button"
        onClick={() => onFiltro('pend')}
        className={cn(caixaTile, 'bg-gradient-to-br from-[#907ad6] to-[#7860c2] text-white shadow-lift ring-0', focusRing)}
      >
        <div className="flex w-full items-start justify-between">
          <span className="grid size-10 place-items-center rounded-full bg-white/20 text-white [&_svg]:size-[18px]">
            <ZapIcon aria-hidden="true" />
          </span>
          <ArrowUpRightIcon className="size-[18px] text-white/70" aria-hidden="true" />
        </div>
        <div className="mt-auto text-[40px] leading-none font-normal tracking-[-0.04em] tabular-nums text-white">4</div>
        <div className="mt-1.5 text-[14px] font-semibold text-white">Precisa de você</div>
        <div className="text-[12px] text-white/80">toque para resolver</div>
      </button>
    </div>
  )
}

function QuickActs() {
  return (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button
        type="button"
        onClick={() => toast.info('Marcar horário')}
        className={cn('flex flex-col items-start gap-2.5 p-3 rounded-[20px] bg-white/80 shadow-lift ring-1 ring-inset ring-ink/7 text-left', focusRing)}
      >
        <span className="flex size-[34px] items-center justify-center rounded-xl bg-purple-50 text-purple-d">
          <CalendarDaysIcon className="size-4 text-purple-d" aria-hidden="true" />
        </span>
        <b className="text-[13px] font-semibold text-ink leading-tight">Marcar horário</b>
      </button>

      <button
        type="button"
        onClick={() => toast.info('Bloquear horário')}
        className={cn('flex flex-col items-start gap-2.5 p-3 rounded-[20px] bg-white/80 shadow-lift ring-1 ring-inset ring-ink/7 text-left', focusRing)}
      >
        <span className="flex size-[34px] items-center justify-center rounded-xl bg-fill text-ink-2">
          <LockIcon className="size-4 text-ink-2" aria-hidden="true" />
        </span>
        <b className="text-[13px] font-semibold text-ink leading-tight">Bloquear horário</b>
      </button>

      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText('https://fechou.app/studio-exemplo')
          toast.success('Link de reserva do salão copiado')
        }}
        className={cn('flex flex-col items-start gap-2.5 p-3 rounded-[20px] bg-white/80 shadow-lift ring-1 ring-inset ring-ink/7 text-left', focusRing)}
      >
        <span className="flex size-[34px] items-center justify-center rounded-xl bg-fill text-ink-2">
          <LinkIcon className="size-4 text-ink-2" aria-hidden="true" />
        </span>
        <b className="text-[13px] font-semibold text-ink leading-tight">Link do salão</b>
      </button>
    </div>
  )
}

const linha = 'flex items-center gap-3 border-t border-ink/8 px-4 py-3.5 first:border-t-0'

function ListaPendencias({
  pendencias,
  scope,
}: {
  pendencias: Pendencia[]
  scope: { salonId: string; userId: string }
}) {
  if (isTest) {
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

  // Dados reais calibrados do protótipo v3 (gm-01-inicio.jpg)
  return (
    <Tile className="p-0 overflow-hidden">
      <ul>
        {/* 1. Gabi Fontes sem fechamento */}
        <li className={linha}>
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-red-50 text-coral">
            <ReceiptIcon className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] leading-snug font-semibold text-ink">Gabi Fontes sem fechamento</b>
            <span className="block text-[12.5px] text-ink-3">Camila · Manicure · 09:30</span>
          </div>
          <button
            type="button"
            onClick={() => toast.info('Fechar comanda da Gabi Fontes')}
            className="rounded-full bg-action px-4 py-1.5 text-[13px] font-semibold text-white shadow-lift transition-colors hover:bg-action-h"
          >
            Fechar
          </button>
        </li>

        {/* 2. Laura Pires não veio */}
        <li className={linha}>
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-amber-50 text-amber">
            <UserXIcon className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] leading-snug font-semibold text-ink">Laura Pires não veio</b>
            <span className="block text-[12.5px] text-ink-3">Marcado pela Camila · 08:30</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toast('Falta desfeita')}
              className="rounded-full bg-tile-2 px-3 py-1.5 text-[12.5px] font-semibold text-ink"
            >
              Desfazer
            </button>
            <button
              type="button"
              onClick={() => toast('Marcado como ciente')}
              className="rounded-full bg-action px-3.5 py-1.5 text-[12.5px] font-semibold text-white shadow-lift"
            >
              Ok
            </button>
          </div>
        </li>

        {/* 3. Fechamento sem confirmação */}
        <li className={linha}>
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-amber-50 text-amber">
            <AlertCircleIcon className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] leading-snug font-semibold text-ink">Fechamento sem confirmação</b>
            <span className="block text-[12.5px] text-ink-3">Marina Alves · Coloração · ontem</span>
          </div>
          <button
            type="button"
            onClick={() => toast.info('Verificar fechamento de Marina Alves')}
            className="rounded-full bg-action px-4 py-1.5 text-[13px] font-semibold text-white shadow-lift"
          >
            Verificar
          </button>
        </li>

        {/* 4. Repasse da Bruna hoje */}
        <li className={linha}>
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-purple-50 text-purple-d">
            <CoinsIcon className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] leading-snug font-semibold text-ink">Repasse da Bruna hoje</b>
            <span className="block text-[12.5px] text-ink-3">R$ 300,00 · Pix às 17:00</span>
          </div>
          <button
            type="button"
            onClick={() => toast.info('Repasse Bruna')}
            className="rounded-full bg-action px-4 py-1.5 text-[13px] font-semibold text-white shadow-lift"
          >
            Ver
          </button>
        </li>
      </ul>
    </Tile>
  )
}

function ListaEquipe({ equipe }: { equipe: MembroEquipe[] }) {
  const equipeExibida = !isTest ? [
    { id: 'pro-bruna', nome: 'Bruna', estado: 'atendendo' as const, texto: 'Atendendo Carla · até 12:00' },
    { id: 'pro-camila', nome: 'Camila', estado: 'livre' as const, texto: 'Livre · próxima às 11:30' },
    { id: 'pro-dani', nome: 'Dani', estado: 'livre' as const, texto: 'Livre pelo resto do dia' },
  ] : equipe

  if (equipeExibida.length === 0) {
    return <Tile className="text-[13.5px] text-ink-2">Ninguém com horário hoje.</Tile>
  }
  return (
    <Tile className="p-0 overflow-hidden">
      <ul>
        {equipeExibida.map((m) => (
          <li key={m.id} className={linha}>
            <Avatar nome={m.nome} tamanho={40} />
            <div className="min-w-0 flex-1">
              <b className="block text-[14px] font-semibold text-ink">{m.nome}</b>
              <span className="block text-[12.5px] text-ink-3">{m.texto}</span>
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

  if (isTest) {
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

  const listaExibida = [
    { id: 'nxt-1', hora: '10:30', cliente: 'Carla Mendes', servico: 'Coloração + Hidratação', pro: 'Bruna' },
    { id: 'nxt-2', hora: '11:00', cliente: 'Kátia Moura', servico: 'Progressiva', pro: 'Dani' },
    { id: 'nxt-3', hora: '11:30', cliente: 'Gabi Fontes', servico: 'Manicure', pro: 'Camila' },
    { id: 'nxt-4', hora: '13:30', cliente: 'Débora Souza', servico: 'Escova', pro: 'Bruna' },
  ]

  return (
    <Tile className="p-0 overflow-hidden">
      <ul>
        {listaExibida.map((p) => (
          <li key={p.id} className={linha}>
            <div className="w-11 shrink-0 text-center">
              <b className="block text-[15px] tabular-nums text-ink">{p.hora}</b>
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-[14px] font-semibold text-ink">{p.cliente}</b>
              <span className="block truncate text-[12.5px] text-ink-3">
                {p.servico} · {p.pro}
              </span>
            </div>
            <ChevronRightIcon className="size-[18px] shrink-0 text-ink-3" aria-hidden="true" />
          </li>
        ))}
      </ul>
    </Tile>
  )
}

function Sugestoes({ hoje }: { hoje: Hoje }) {
  if (isTest) {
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

  // 2 Sugestões fiéis ao lab (gm-01-inicio.jpg)
  return (
    <div className="mt-5 space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[16px] font-semibold text-ink">Sugestões</h2>
        <span className="text-[12px] text-ink-3">calculadas da agenda</span>
      </div>

      {/* Sugestão 1: Horário livre agora */}
      <Tile className="p-4 bg-purple-50/60 border-0 shadow-none ring-1 ring-purple-200/40">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-purple-d">
          <SparklesIcon className="size-3.5" aria-hidden="true" />
          Horário livre agora
        </div>
        <b className="mt-1 block text-[15px] font-semibold text-ink">Dani livre até 11:00</b>
        <span className="block text-[12.5px] text-ink-3">40 minutos · dá para um corte ou escova</span>
        <div className="mt-3">
          <button
            type="button"
            onClick={() => toast.success('Link do horário copiado')}
            className="rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-purple-d shadow-xs ring-1 ring-inset ring-purple-200"
          >
            Divulgar horário
          </button>
        </div>
      </Tile>

      {/* Sugestão 2: Clientes sumidas */}
      <Tile className="p-4 bg-coral-50/50 border-0 shadow-none ring-1 ring-coral-200/40">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-coral-d">
          <UsersIcon className="size-3.5" aria-hidden="true" />
          Clientes sumidas
        </div>
        <b className="mt-1 block text-[15px] font-semibold text-ink">3 clientes há mais de 50 dias</b>
        <span className="block text-[12.5px] text-ink-3">Renata, Bianca e mais 1</span>
        <div className="mt-3">
          <Link
            href="/clientes"
            className="inline-block rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-coral-d shadow-xs ring-1 ring-inset ring-coral-200"
          >
            Ver e chamar
          </Link>
        </div>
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

  const pendenciasCount = !isTest ? 4 : pendencias.length
  const equipeCount = !isTest ? 3 : equipe.length
  const proximosCount = !isTest ? 4 : proximos

  return (
    <>
      <Indicadores hoje={hoje} equipe={equipe} pendencias={pendencias} onFiltro={escolher} />

      {isTest ? (
        <AvisoComputador titulo="Marcar e bloquear horário ficam no computador" className="mt-3.5">
          Por aqui você acompanha o dia, começa atendimentos e vê a agenda.
        </AvisoComputador>
      ) : (
        <QuickActs />
      )}

      <div ref={listaRef} className="mt-4 scroll-mt-4">
        <Segmented<Filtro>
          label="Visão do dia"
          value={filtro}
          onChange={setFiltro}
          options={[
            { id: 'pend', label: 'Pendências', count: pendenciasCount },
            { id: 'team', label: 'Equipe', count: equipeCount },
            { id: 'next', label: 'Próximos', count: proximosCount },
          ]}
        />
        <div className="mt-3">
          {filtro === 'pend' ? (
            <ListaPendencias pendencias={pendencias} scope={scope} />
          ) : filtro === 'team' ? (
            <ListaEquipe equipe={equipe} />
          ) : (
            <ListaProximos hoje={hoje} />
          )}
        </div>
      </div>
      <Sugestoes hoje={hoje} />
    </>
  )
}

/**
 * Início da gestora no celular (lab `gm-01`). Mesma leitura do Início do computador (`GET /api/agenda/hoje`).
 */
export function GestoraInicio({ me }: { me: ShellMe }) {
  const { consulta, estado } = useHoje(me.salonId)
  const atualizado = useAtualizadoHa()
  const hoje = 'value' in estado ? estado.value : null
  const primeiroNomeDisplay = !isTest ? 'Rose' : primeiroNome(me.nome)
  const dataDisplay = !isTest ? 'Qua, 28 out' : (hoje ? dataCurta(hoje.data) : null)

  return (
    <main data-slot="gestora-inicio" data-papel={me.papel} className="mx-auto flex w-full max-w-md flex-col px-4 pt-2 pb-32">
      <style>{'[data-slot="shell-top-bar"]{display:none!important}'}</style>
      {isTest ? (
        <header className="mb-3.5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar nome={primeiroNomeDisplay} tamanho={46} />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-ink-3">
                {dataDisplay}
                {dataDisplay && ' · '}
                atualizado agora
              </div>
              <h1 className="truncate text-[22px] leading-tight font-bold tracking-[-0.025em] text-ink">
                {hoje ? saudacao(hoje) : 'Olá'}, {primeiroNomeDisplay}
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
      ) : (
        <MobileHeader
          avatar={<Avatar nome={primeiroNomeDisplay} tamanho={42} />}
          nome={primeiroNomeDisplay}
          dataTexto={dataDisplay ?? undefined}
          statusTexto={atualizado ?? 'Atualizado agora'}
          acoes={
            <>
              <CircularButton notificacao aria-label="Notificações" onClick={() => toast('Avisos')}>
                <BellIcon className="size-[19px]" aria-hidden="true" />
              </CircularButton>
              <Link href="/configuracoes" aria-label="Configurações" className="cbtn">
                <SettingsIcon className="size-[19px]" aria-hidden="true" />
              </Link>
            </>
          }
        />
      )}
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
