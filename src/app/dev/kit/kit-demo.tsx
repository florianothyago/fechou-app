'use client'

import * as React from 'react'
import {
  BanIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  HelpCircleIcon,
  ScissorsIcon,
  SearchIcon,
  UserXIcon,
  UsersIcon,
} from 'lucide-react'

import { Toaster } from '@/components/ui/sonner'
import {
  CommandSearch,
  Money,
  Pill,
  PillGroup,
  PillTag,
  ReadStateView,
  SectionHeader,
  Segmented,
  Sheet3,
  SidePanel,
  Tile,
  toastUndo,
  type CommandSearchGroup,
} from '@/components/v3'
import type { ReadState } from '@/features/shared/feedback/read-state'

const swatches = [
  { name: 'Roxo', hint: 'marca', cls: 'bg-purple' },
  { name: 'Coral', hint: 'ação', cls: 'bg-coral' },
  { name: 'Creme', hint: 'fundo', cls: 'bg-background ring-1 ring-ink/10' },
  { name: 'Material', hint: 'branco 60% + desfoque', cls: 'bg-tile/60 ring-1 ring-ink/10' },
  { name: 'Tinta', hint: 'texto', cls: 'bg-ink' },
  { name: 'Vidro', hint: 'roxo para coral', cls: 'bg-gradient-to-br from-purple to-coral' },
]

const statuses = [
  { tone: 'info', icon: <ClockIcon />, label: 'Agendado' },
  { tone: 'ok', icon: <CheckIcon />, label: 'Confirmado' },
  { tone: 'bad', icon: <ScissorsIcon />, label: 'Atendendo' },
  { tone: 'ok', icon: <CheckIcon />, label: 'Fechado' },
  { tone: 'bad', icon: <BanIcon />, label: 'Cancelado' },
  { tone: 'warn', icon: <UserXIcon />, label: 'Não veio' },
  { tone: 'warn', icon: <HelpCircleIcon />, label: 'Sem confirmação' },
] as const

const extrato = [
  ['Marina Alves', 'Coloração', 95],
  ['Repasse do salão', 'Comissão', 300],
  ['Paula Santos', 'Hidratação', 180],
  ['Carla Mendes', 'Coloração', 170],
] as const

const now = '2026-10-29T13:16:00.000Z'
const ready: ReadState<string[]> = { status: 'ready', value: ['Coloração'], updatedAt: now }

function Section({ children }: { children: React.ReactNode }) {
  return <section className="mt-10">{children}</section>
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <small className="text-xs text-ink-2">{label}</small>
      {children}
    </div>
  )
}

export function KitDemo() {
  const [seg, setSeg] = React.useState('pend')
  const [filter, setFilter] = React.useState<'all' | 'conf' | 'team'>('all')
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [panelOpen, setPanelOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [last, setLast] = React.useState('')

  const groups: CommandSearchGroup[] = [
    {
      heading: 'Clientes',
      items: [
        { id: 'c1', label: 'Carla Mendes', hint: '9ª visita', icon: <UsersIcon />, onSelect: () => setLast('Carla Mendes') },
        { id: 'c2', label: 'Laura Pires', hint: '3ª visita', icon: <UsersIcon />, onSelect: () => setLast('Laura Pires') },
      ],
    },
    {
      heading: 'Agendamentos de hoje',
      items: [{ id: 'a1', label: 'Coloração + Hidratação', hint: '10:30', icon: <CalendarIcon />, onSelect: () => setLast('Coloração') }],
    },
    {
      heading: 'Ações',
      items: [
        { id: 'x1', label: 'Marcar horário', onSelect: () => setLast('Marcar horário') },
        { id: 'x2', label: 'Fechar caixa', onSelect: () => setLast('Fechar caixa') },
      ],
    },
  ]

  const states: { label: string; state: ReadState<string[]> }[] = [
    { label: 'Carregando', state: { status: 'loading' } },
    { label: 'Vazio', state: { status: 'ready', value: [], updatedAt: now } },
    { label: 'Erro', state: { status: 'error', error: new Error('falha') } },
    { label: 'Desatualizado', state: { status: 'stale', value: ['Coloração'], error: new Error('falha'), updatedAt: now } },
  ]

  return (
    <main className="relative min-h-dvh overflow-x-clip bg-background pb-32 text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[460px] overflow-hidden">
        <i className="absolute top-2.5 -left-16 size-[260px] rounded-full bg-purple/40 blur-[46px]" />
        <i className="absolute top-24 -right-14 size-[230px] rounded-full bg-coral/40 blur-[46px]" />
        <i className="absolute top-48 left-28 size-[180px] rounded-full bg-amber/25 blur-[46px]" />
      </div>

      <div className="relative mx-auto max-w-[1040px] px-4 pt-6 md:px-8">
        <p className="text-[12.5px] text-ink-2">Fechou · kit v3 · só em desenvolvimento</p>
        <h1 className="text-[40px] leading-none font-light tracking-[-0.035em]">
          Kit <b className="font-medium">visual</b>
        </h1>
        <p className="mt-3 max-w-[760px] text-sm text-ink-2">
          Componentes da nova linguagem, com os estados que importam: normal, carregando, desatualizado, sem
          confirmação e erro. Esta página não existe em produção.
        </p>

        <Section>
          <SectionHeader title="Cores" hint="mantidas" description="O coral é só para a ação principal da tela. O vidro aparece uma vez por tela." />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {swatches.map((s) => (
              <Tile key={s.name} className="p-2.5">
                <i className={`block h-14 rounded-card ${s.cls}`} />
                <b className="mt-2 block text-[13px] font-semibold">{s.name}</b>
                <span className="text-xs text-ink-2">{s.hint}</span>
              </Tile>
            ))}
          </div>
        </Section>

        <Section>
          <SectionHeader title="Tipografia" hint="Poppins" description="Números grandes em peso leve (300). Os centavos ficam menores para ler o valor de relance." />
          <Tile className="grid max-w-[760px] gap-4">
            <Row label="Valor de destaque · 46/300">
              <Money value={1250} className="text-[46px]" />
            </Row>
            <Row label="Saudação · 32/300">
              <span className="text-[32px] leading-tight font-light tracking-[-0.035em]">
                Bom dia, <b className="font-medium">Bruna</b>
              </span>
            </Row>
            <Row label="Seção · 17/500">
              <span className="text-[17px] font-medium">Agenda de hoje</span>
            </Row>
            <Row label="Detalhe · 12/400">
              <span className="text-xs text-ink-2">10:30 – 12:00 · 9ª visita</span>
            </Row>
          </Tile>
        </Section>

        <Section>
          <SectionHeader title="Valor" hint="Money" description="O mesmo valor em cada situação. Ninguém confunde um erro com R$ 0." />
          <Tile className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Row label="Normal">
              <Money value={230} className="text-[28px]" />
            </Row>
            <Row label="Desatualizado">
              <Money value={230} state="stale" className="text-[28px]" />
              <small className="text-xs text-ink-2">valor das 10:16</small>
            </Row>
            <Row label="Sem confirmação">
              <Money value={230} state="unsure" className="text-[28px]" />
              <small className="text-xs font-semibold text-amber">verificar</small>
            </Row>
            <Row label="Erro">
              <Money value={null} className="text-[28px]" />
              <small className="text-xs text-ink-2">Não carregou</small>
            </Row>
          </Tile>
        </Section>

        <Section>
          <SectionHeader title="Cartão de indicador" hint="Tile" description="Vidro no destaque da tela; opaco em listas e gráficos; secundário em tile-2." />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Tile variant="glass">
              <small className="text-xs text-ink-2">Vidro · destaque</small>
              <div className="mt-2">
                <Money value={1070} className="text-[30px]" />
              </div>
              <span className="text-xs text-ink-2">Previsto hoje</span>
            </Tile>
            <Tile variant="solid">
              <small className="text-xs text-ink-2">Opaca · lista e gráfico</small>
              <div className="mt-2 text-[30px] leading-none font-light tracking-[-0.04em]">
                4<span className="text-[15px] text-ink-2"> de 12</span>
              </div>
              <span className="text-xs text-ink-2">Fechados</span>
            </Tile>
            <Tile variant="muted">
              <small className="text-xs text-ink-2">Secundária</small>
              <div className="mt-2 text-[30px] leading-none font-light tracking-[-0.04em]">75%</div>
              <span className="text-xs text-ink-2">Dia em dia</span>
            </Tile>
          </div>
        </Section>

        <Section>
          <SectionHeader title="Pílulas e etiquetas" hint="Segmented · Pill · PillTag" description="Filtros com controle segmentado e polegar animado (setas movem a opção). A etiqueta de status sempre leva texto e ícone." />
          <div className="flex max-w-xl flex-col gap-4">
            <Segmented
              label="Visão do dia"
              value={seg}
              onChange={setSeg}
              options={[
                { id: 'pend', label: 'Pendências', count: 4 },
                { id: 'team', label: 'Equipe' },
                { id: 'next', label: 'Próximos', count: 4 },
              ]}
            />
            <PillGroup label="Filtrar atendimentos">
              <Pill pressed={filter === 'all'} count={6} onClick={() => setFilter('all')}>
                Todos
              </Pill>
              <Pill pressed={filter === 'conf'} count={3} onClick={() => setFilter('conf')}>
                Confirmados
              </Pill>
              <Pill pressed={filter === 'team'} onClick={() => setFilter('team')}>
                Equipe
              </Pill>
            </PillGroup>
            <div className="flex flex-wrap gap-2">
              {statuses.map((s) => (
                <PillTag key={s.label} tone={s.tone} icon={s.icon}>
                  {s.label}
                </PillTag>
              ))}
            </div>
          </div>
        </Section>

        <Section>
          <SectionHeader title="Estados" hint="ReadStateView" description="Carregamento com a forma do conteúdo, vazio que explica, erro com saída e dado desatualizado com o horário da última atualização." />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {states.map(({ label, state }) => (
              <Row key={label} label={label}>
                <ReadStateView
                  state={state}
                  rows={2}
                  isEmpty={(v) => v.length === 0}
                  empty={{ title: 'Nenhuma comanda ainda', description: 'Seu cardápio de serviços está pronto para receber.' }}
                  onRetry={() => setLast('Tentar de novo')}
                >
                  {(value) => (
                    <Tile>
                      <b className="text-sm">{value[0]}</b>
                      <div className="mt-1">
                        <Money value={230} state={state.status === 'stale' ? 'stale' : 'normal'} className="text-2xl" />
                      </div>
                    </Tile>
                  )}
                </ReadStateView>
              </Row>
            ))}
            <Row label="Pronto">
              <ReadStateView state={ready}>{(value) => <Tile>{value[0]}</Tile>}</ReadStateView>
            </Row>
          </div>
        </Section>

        <Section>
          <SectionHeader title="Folha, painel e busca" hint="Sheet3 · SidePanel · CommandSearch" description="Esc fecha folha e painel; o foco volta ao botão que abriu. A busca abre com / (fora de campos) ou Ctrl/⌘+K." />
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => setSheetOpen(true)} className="min-h-12 rounded-full bg-action px-5 text-sm font-semibold text-white shadow-lift focus-visible:ring-2 focus-visible:ring-purple-d focus-visible:ring-offset-2 focus-visible:outline-none">
              Abrir folha
            </button>
            <button type="button" onClick={() => setPanelOpen(true)} className="min-h-12 rounded-full bg-tile-2 px-5 text-sm font-semibold text-ink focus-visible:ring-2 focus-visible:ring-purple-d focus-visible:ring-offset-2 focus-visible:outline-none">
              Abrir painel lateral
            </button>
            <button type="button" onClick={() => setSearchOpen(true)} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-tile/80 px-5 text-sm font-medium text-ink-2 ring-1 ring-ink/14 focus-visible:ring-2 focus-visible:ring-purple-d focus-visible:ring-offset-2 focus-visible:outline-none">
              <SearchIcon className="size-4" aria-hidden="true" />
              Buscar
              <kbd className="rounded-md bg-ink/6 px-1.5 text-xs">/</kbd>
            </button>
          </div>
          {last ? <p className="mt-3 text-[13px] text-ink-2" role="status">Última escolha: {last}</p> : null}
        </Section>

        <Section>
          <SectionHeader title="Aviso com Desfazer" hint="toastUndo" description="Ação reversível mostra o aviso por 5 segundos. Desfazer chama um comando, não só reverte a tela." />
          <button
            type="button"
            onClick={() => toastUndo('Carla marcada como não compareceu', () => setLast('Desfeito: Carla'))}
            className="min-h-12 rounded-full bg-ink px-5 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-purple-d focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Marcar não compareceu
          </button>
        </Section>
      </div>

      <Sheet3
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Extrato"
        description="Ganhos de hoje, atendimento por atendimento."
        footer={
          <button type="button" onClick={() => setSheetOpen(false)} className="rounded-full bg-action font-semibold text-white focus-visible:ring-2 focus-visible:ring-purple-d focus-visible:ring-offset-2 focus-visible:outline-none">
            Entendi
          </button>
        }
      >
        <ul className="flex flex-col divide-y divide-hair">
          {extrato.map(([nome, sub, valor]) => (
            <li key={nome} className="flex min-h-14 items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <b className="block text-sm font-medium">{nome}</b>
                <span className="text-xs text-ink-2">{sub}</span>
              </span>
              <Money value={valor} className="text-lg" />
            </li>
          ))}
        </ul>
      </Sheet3>

      <SidePanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title="Carla Mendes"
        description="Coloração + Hidratação · 10:30"
        footer={<PillTag tone="info" icon={<ClockIcon />}>Agendado</PillTag>}
      >
        <Tile variant="muted" className="grid gap-1">
          <small className="text-xs text-ink-2">Total previsto</small>
          <Money value={200} className="text-4xl" />
        </Tile>
      </SidePanel>

      <CommandSearch groups={groups} open={searchOpen} onOpenChange={setSearchOpen} />
      <Toaster position="bottom-center" />
    </main>
  )
}
