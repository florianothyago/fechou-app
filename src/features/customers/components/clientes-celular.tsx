'use client'

import * as React from 'react'
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ChevronLeftIcon,
  MailIcon,
  MessageCircleIcon,
  PhoneIcon,
  PlusIcon,
  QuoteIcon,
  ScissorsIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { cn } from '@/lib/utils'

export interface ClientesCelularProps {
  salaoId: string
  papel: string
}

interface ClienteData {
  nome: string
  tel: string
  desde: string
  visitas: number
  media: number
  ultimaVisita: string
  tag: { texto: string; tom: 'ok' | 'wait' | 'live' | 'warn' }
  aniversario?: string
  email?: string
  origem?: string
  cuidados?: string[]
  consentimento?: string
  observacao?: string
  sumidaDias?: number
  historico?: Array<{ data: string; servico: string; profissional: string; valor: number }>
}

const CLIENTES_LAB: ClienteData[] = [
  {
    nome: 'Carla Mendes',
    tel: '(11) 98765-4321',
    desde: 'mar/2025',
    visitas: 9,
    media: 182,
    ultimaVisita: '30 set',
    tag: { texto: 'Hoje 10:30', tom: 'ok' },
    aniversario: '14/03',
    email: 'carla.m@exemplo.com',
    origem: 'Indicação',
    cuidados: ['Couro cabeludo sensível'],
    consentimento: '29 out 2026',
    observacao: 'Quer o tom um pouco mais claro que da última vez.',
    historico: [
      { data: '30 set', servico: 'Coloração + Hidratação', profissional: 'Bruna', valor: 200 },
      { data: '19 ago', servico: 'Coloração', profissional: 'Bruna', valor: 170 },
      { data: '08 jul', servico: 'Corte', profissional: 'Bruna', valor: 80 },
    ],
  },
  {
    nome: 'Marina Alves',
    tel: '(11) 98111-2233',
    desde: 'fev/2025',
    visitas: 11,
    media: 110,
    ultimaVisita: 'Ontem',
    tag: { texto: 'Volta em ~5 sem', tom: 'wait' },
    aniversario: '25/08',
    email: 'marina.a@exemplo.com',
    origem: 'Instagram',
    historico: [{ data: 'Ontem', servico: 'Coloração', profissional: 'Bruna', valor: 190 }],
  },
  {
    nome: 'Kátia Moura',
    tel: '(11) 97222-3344',
    desde: 'jun/2025',
    visitas: 6,
    media: 210,
    ultimaVisita: '15 jul',
    tag: { texto: 'Hoje 11:00', tom: 'live' },
    aniversario: '10/11',
    email: 'katia.m@exemplo.com',
    origem: 'Instagram',
    historico: [{ data: '15 jul', servico: 'Progressiva', profissional: 'Dani', valor: 250 }],
  },
  {
    nome: 'Renata Costa',
    tel: '(11) 97654-3210',
    desde: 'jan/2025',
    visitas: 7,
    media: 95,
    ultimaVisita: '31 ago',
    sumidaDias: 58,
    tag: { texto: 'Sumida há 58 dias', tom: 'warn' },
    aniversario: '02/11',
    email: 'renata.c@exemplo.com',
    origem: 'Instagram',
    observacao: 'Prefere sábado de manhã.',
    historico: [
      { data: '31 ago', servico: 'Corte', profissional: 'Bruna', valor: 80 },
      { data: '26 jul', servico: 'Corte + Escova', profissional: 'Bruna', valor: 140 },
    ],
  },
  {
    nome: 'Bianca Rocha',
    tel: '(11) 99654-4321',
    desde: 'abr/2025',
    visitas: 4,
    media: 105,
    ultimaVisita: '02 set',
    sumidaDias: 56,
    tag: { texto: 'Sumida há 56 dias', tom: 'warn' },
    aniversario: '19/04',
    origem: 'Indicação',
    historico: [{ data: '02 set', servico: 'Escova + Tratamento', profissional: 'Bruna', valor: 110 }],
  },
  {
    nome: 'Débora Souza',
    tel: '(11) 98999-8877',
    desde: 'dez/2024',
    visitas: 15,
    media: 85,
    ultimaVisita: '12 out',
    tag: { texto: 'Hoje 13:30', tom: 'ok' },
    aniversario: '05/01',
    origem: 'Google',
    historico: [{ data: '12 out', servico: 'Escova', profissional: 'Bruna', valor: 60 }],
  },
]

const ORIGEM_NOVAS = [
  { nome: 'Instagram', qtd: 9, cor: '#907AD6' },
  { nome: 'Indicação', qtd: 3, cor: '#F28482' },
  { nome: 'Google', qtd: 1, cor: '#C9C3EE' },
  { nome: 'Passou na frente', qtd: 1, cor: '#E7D2C0' },
]

type FiltroAba = 'todas' | 'sumidas' | 'hoje'

export function ClientesCelular({ salaoId: _salaoId, papel: _papel }: ClientesCelularProps) {
  const [filtro, setFiltro] = React.useState<FiltroAba>('todas')
  const [busca, setBusca] = React.useState('')
  const [clienteSelecionado, setClienteSelecionado] = React.useState<ClienteData | null>(null)

  // Se uma cliente estiver selecionada, renderiza a ficha (gm-04-ficha)
  if (clienteSelecionado) {
    return <FichaClienteCelular cliente={clienteSelecionado} onVoltar={() => setClienteSelecionado(null)} />
  }

  // Filtragem da lista
  const listaFiltrada = CLIENTES_LAB.filter((c) => {
    if (busca.trim()) {
      const q = busca.toLowerCase()
      const matchNome = c.nome.toLowerCase().includes(q)
      const matchTel = c.tel.replace(/\D/g, '').includes(q.replace(/\D/g, ''))
      if (!matchNome && !matchTel) return false
    }

    if (filtro === 'sumidas') return c.tag.tom === 'warn'
    if (filtro === 'hoje') return c.tag.texto.startsWith('Hoje')
    return true
  })

  const countSumidas = CLIENTES_LAB.filter((c) => c.tag.tom === 'warn').length
  const countHoje = CLIENTES_LAB.filter((c) => c.tag.texto.startsWith('Hoje')).length

  return (
    <div className="mx-auto flex w-full max-w-md flex-col pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      {/* Cabeçalho */}
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] text-ink">Clientes</h1>
          <p className="text-[13.5px] text-ink-3">142 clientes · 3 sumidas</p>
        </div>
        <button
          type="button"
          aria-label="Nova cliente"
          onClick={() => toast.info('Nova cliente: nome e WhatsApp')}
          className={cn(
            'grid size-10 place-items-center rounded-full bg-[#17181D] text-white shadow-lift transition-transform active:scale-95',
            focusRing,
          )}
        >
          <PlusIcon className="size-5" aria-hidden="true" strokeWidth={2.4} />
        </button>
      </header>

      {/* Busca */}
      <label className="mt-3.5 flex h-[46px] items-center gap-2.5 rounded-full bg-tile/90 px-4 text-sm shadow-lift ring-1 ring-inset ring-ink/7">
        <SearchIcon className="size-4 text-ink-3 shrink-0" aria-hidden="true" />
        <input
          type="search"
          placeholder="Nome ou telefone"
          aria-label="Buscar cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-3 outline-none"
        />
      </label>

      {/* Controle Segmentado */}
      <div role="group" aria-label="Filtro" className="relative mt-4 flex rounded-full bg-ink/5 p-[3px]">
        <button
          type="button"
          onClick={() => setFiltro('todas')}
          aria-pressed={filtro === 'todas'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
            filtro === 'todas'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Todas</span>
        </button>

        <button
          type="button"
          onClick={() => setFiltro('sumidas')}
          aria-pressed={filtro === 'sumidas'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
            filtro === 'sumidas'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Sumidas</span>
          <em
            className={cn(
              'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold not-italic',
              filtro === 'sumidas' ? 'bg-purple text-white' : 'bg-ink/10 text-ink-2',
            )}
          >
            {countSumidas}
          </em>
        </button>

        <button
          type="button"
          onClick={() => setFiltro('hoje')}
          aria-pressed={filtro === 'hoje'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] transition-all',
            filtro === 'hoje'
              ? 'bg-white font-semibold text-ink shadow-[0_3px_10px_rgba(0,0,0,0.1)]'
              : 'font-medium text-ink-2 hover:text-ink',
            focusRing,
          )}
        >
          <span>Hoje</span>
          <em
            className={cn(
              'grid size-4.5 min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold not-italic',
              filtro === 'hoje' ? 'bg-purple text-white' : 'bg-ink/10 text-ink-2',
            )}
          >
            {countHoje}
          </em>
        </button>
      </div>

      {/* Lista de Clientes */}
      <div className="mt-3.5 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
        {listaFiltrada.length === 0 ? (
          <div className="py-8 text-center text-[13.5px] text-ink-3">Nenhuma cliente encontrada.</div>
        ) : (
          listaFiltrada.map((c) => (
            <div
              key={c.nome}
              role="button"
              tabIndex={0}
              onClick={() => setClienteSelecionado(c)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setClienteSelecionado(c)
                }
              }}
              className={cn(
                'flex cursor-pointer items-center gap-3 py-2.5 transition-colors active:opacity-70',
                focusRing,
              )}
            >
              <Avatar nome={c.nome} tamanho={40} />
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-semibold text-ink">{c.nome}</b>
                <span className="block truncate text-[12px] text-ink-3">
                  Última visita {c.ultimaVisita} · {c.visitas} visitas
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold',
                  c.tag.tom === 'ok' && 'bg-[#2E9E6A]/10 text-[#2E9E6A]',
                  c.tag.tom === 'wait' && 'bg-black/5 text-ink',
                  c.tag.tom === 'live' && 'bg-[#F28482]/12 text-[#E07A5F]',
                  c.tag.tom === 'warn' && 'bg-[#C9831A]/12 text-[#C9831A]',
                )}
              >
                {c.tag.texto}
              </span>
            </div>
          ))
        )}
      </div>

      {/* De onde vêm as clientes novas */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">De onde vêm as clientes novas</h2>
          <span className="text-[12px] text-ink-3">outubro · exemplo</span>
        </div>

        <div className="mt-2 rounded-[22px] bg-tile/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
          {/* Barra segmentada */}
          <div className="flex h-2.5 gap-1 overflow-hidden rounded-full">
            {ORIGEM_NOVAS.map((orig) => (
              <span key={orig.nome} style={{ flex: orig.qtd, backgroundColor: orig.cor }} className="rounded-sm" />
            ))}
          </div>

          {/* Legenda */}
          <div className="mt-3 flex flex-col divide-y divide-ink/5 text-[13px]">
            {ORIGEM_NOVAS.map((orig) => (
              <div key={orig.nome} className="flex items-center gap-2.5 py-1.5 text-ink-2">
                <span style={{ backgroundColor: orig.cor }} className="size-2.5 shrink-0 rounded-xs" />
                <span className="flex-1">{orig.nome}</span>
                <b className="font-semibold text-ink tabular-nums">{orig.qtd}</b>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sugestão */}
      {filtro !== 'hoje' ? (
        <section className="mt-5">
          <h2 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">Sugestão</h2>
          <div className="mt-2 rounded-[22px] bg-gradient-to-br from-[#FDECEA]/90 to-[#F9DCD9]/80 p-4 shadow-lift ring-1 ring-inset ring-ink/7">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7A2E2C]/80">
              <UsersIcon className="size-3.5" aria-hidden="true" />
              <span>Clientes sumidas</span>
            </div>
            <b className="mt-2 block text-[15px] font-semibold tracking-[-0.01em] text-[#7A2E2C]">
              Renata e Bianca há mais de 50 dias
            </b>
            <span className="mt-0.5 block text-[12px] text-[#7A2E2C]/80">Juntas, ~R$ 190 por visita</span>
            <div className="mt-3 flex items-center justify-between border-t border-[#7A2E2C]/10 pt-2.5">
              <span className="text-[13px] font-semibold text-[#7A2E2C]">Chamar no WhatsApp</span>
              <button
                type="button"
                aria-label="Chamar no WhatsApp"
                onClick={() => toast.info('Abriria o WhatsApp com mensagem pronta para cada uma')}
                className="grid size-8.5 place-items-center rounded-full bg-white/70 text-[#7A2E2C] shadow-sm transition-transform active:scale-95"
              >
                <ArrowUpRightIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}

/**
 * Ficha da cliente no celular (lab `gm-04-ficha`):
 * Avatar grande, contatos rápidos, números principais, perfil e cuidados.
 */
function FichaClienteCelular({ cliente, onVoltar }: { cliente: ClienteData; onVoltar: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col pb-32">
      <style>{`[data-slot="shell-top-bar"]{display:none!important}`}</style>
      {/* Barra de Ações do Topo */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onVoltar}
          aria-label="Voltar"
          className={cn(
            'glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-95',
            focusRing,
          )}
        >
          <ChevronLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => toast.info('Editar cliente')}
          aria-label="Editar"
          className={cn(
            'glass grid size-10 place-items-center rounded-full text-ink transition-transform active:scale-95',
            focusRing,
          )}
        >
          <SettingsIcon className="size-4.5" aria-hidden="true" />
        </button>
      </div>

      {/* Perfil Central */}
      <div className="mt-3 text-center">
        <Avatar nome={cliente.nome} tamanho={84} className="mx-auto shadow-md" />
        <h1 className="mt-2.5 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">
          {cliente.nome}
        </h1>
        <p className="mt-1 text-[13px] text-ink-3">
          {cliente.tel} · cliente desde {cliente.desde}
        </p>
      </div>

      {/* Ações Rápidas */}
      <div className="mt-5 grid grid-cols-3 gap-3 text-center">
        <button
          type="button"
          onClick={() => toast.info(`Ligar para ${cliente.nome}`)}
          className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
        >
          <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
            <PhoneIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="text-[12.5px] font-medium text-ink">Ligar</span>
        </button>

        <button
          type="button"
          onClick={() => toast.info(`WhatsApp com ${cliente.nome}`)}
          className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
        >
          <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
            <MessageCircleIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="text-[12.5px] font-medium text-ink">WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => toast.info(`Agendar para ${cliente.nome}`)}
          className="flex flex-col items-center gap-1.5 transition-transform active:scale-95"
        >
          <span className="glass grid size-12 place-items-center rounded-full text-ink shadow-lift">
            <CalendarIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="text-[12.5px] font-medium text-ink">Agendar</span>
        </button>
      </div>

      {/* 3 Cartões de Estatísticas */}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
          <div className="text-[19px] font-bold text-ink">{cliente.visitas}</div>
          <div className="text-[11.5px] text-ink-3">visitas</div>
        </div>
        <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
          <div className="text-[19px] font-bold text-ink">R$ {cliente.media}</div>
          <div className="text-[11.5px] text-ink-3">por visita</div>
        </div>
        <div className="rounded-2xl bg-tile/90 p-3.5 text-center shadow-lift ring-1 ring-inset ring-ink/7">
          <div className="text-[19px] font-bold text-ink">{cliente.ultimaVisita}</div>
          <div className="text-[11.5px] text-ink-3">última visita</div>
        </div>
      </div>

      {/* Banner de Sumida (se houver) */}
      {cliente.sumidaDias ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-amber-500/10 p-3.5 ring-1 ring-amber-500/20">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-amber-700 shadow-sm">
            <UsersIcon className="size-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px] font-semibold text-ink">Não vem há {cliente.sumidaDias} dias</b>
            <span className="block text-[11.5px] text-ink-3">Costuma voltar a cada 5 semanas</span>
          </div>
          <button
            type="button"
            onClick={() => toast.info('Abriria o WhatsApp com mensagem pronta')}
            className="shrink-0 rounded-full bg-[#17181D] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-lift"
          >
            Chamar
          </button>
        </div>
      ) : null}

      {/* Seção Perfil */}
      <section className="mt-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Perfil</h2>
          <button
            type="button"
            onClick={() => toast.info('Editar perfil da cliente')}
            className="text-[13px] font-medium text-purple hover:underline"
          >
            Editar
          </button>
        </div>

        <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
          <div className="flex items-center gap-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
              <CalendarIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[13.5px] font-medium text-ink">Aniversário</b>
              <span className="block text-[12px] text-ink-3">{cliente.aniversario || 'Não informado'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
              <MailIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[13.5px] font-medium text-ink">E-mail</b>
              <span className="block text-[12px] text-ink-3">{cliente.email || 'Não informado'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
              <SparklesIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[13.5px] font-medium text-ink">Como conheceu</b>
              <span className="block text-[12px] text-ink-3">{cliente.origem || 'Não informado'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Seção Cuidados */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Cuidados</h2>
          <span className="text-[12px] text-ink-3">dado de saúde</span>
        </div>

        <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
          {cliente.cuidados && cliente.cuidados.length > 0 ? (
            <>
              {cliente.cuidados.map((cuidado) => (
                <div key={cuidado} className="flex items-center gap-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/10 text-amber-700">
                    <AlertTriangleIcon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-[13.5px] font-semibold text-ink">{cuidado}</b>
                    <span className="block text-[12px] text-ink-3">Aparece para a profissional antes do atendimento</span>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-700">
                  <ShieldCheckIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13.5px] font-medium text-ink">Autorização da cliente</b>
                  <span className="block text-[12px] text-ink-3">
                    Aceita em {cliente.consentimento ?? '29 out 2026'} · pela página de reserva
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="py-4 text-center text-[12.5px] text-ink-3">
              <b>Nenhum cuidado informado</b>
              <p className="mt-0.5">A cliente pode completar pelo link da reserva, ou a equipe registra no atendimento.</p>
            </div>
          )}
        </div>
      </section>

      {/* Observação (se houver) */}
      {cliente.observacao ? (
        <section className="mt-5">
          <h2 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">Observação</h2>
          <div className="mt-2 flex items-start gap-2.5 rounded-[22px] bg-tile/90 p-3.5 shadow-lift ring-1 ring-inset ring-ink/7 text-[13px] text-ink">
            <QuoteIcon className="size-4 text-purple shrink-0 mt-0.5" aria-hidden="true" />
            <span>{cliente.observacao}</span>
          </div>
        </section>
      ) : null}

      {/* Histórico */}
      {cliente.historico && cliente.historico.length > 0 ? (
        <section className="mt-5">
          <h2 className="px-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">Histórico</h2>
          <div className="mt-2 divide-y divide-ink/6 rounded-[22px] bg-tile/90 px-4 py-1 shadow-lift ring-1 ring-inset ring-ink/7">
            {cliente.historico.map((h, i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 text-ink-2">
                  <ScissorsIcon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[13.5px] font-semibold text-ink">{h.servico}</b>
                  <span className="block text-[12px] text-ink-3">
                    {h.data} · com {h.profissional}
                  </span>
                </div>
                <span className="text-[13.5px] font-semibold text-ink tabular-nums">R$ {h.valor},00</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
