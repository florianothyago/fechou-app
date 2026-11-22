# Design System v3 Completo, Vitrine `/dev/kit` e Dashboards Analíticos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar a camada de blocos compostos (`kit-01.jpg`) e de gráficos Fintech Clean Editorial (`ref-03..10`) em `src/components/v3/` e na vitrine `/dev/kit`, enriquecer as consultas de backend com dados reais do PostgreSQL e refatorar as telas de `Financeiro`, `Profissional` e `Clientes` integrando o upgrade Next.js `16.4.6`.

**Architecture:** Três fases sequenciais com fronteiras estritas (`DEC-024`, `DEC-028`, `DEC-031`): (1) componentes puros de apresentação em `src/components/v3/` e `src/components/v3/charts/` (< 200 linhas por arquivo, zero hooks de dados) expostos e testados em `/dev/kit`; (2) enriquecimento das queries `PrismaVisaoGeral.ts`, `PrismaMesV3.ts` e `PrismaGanhosProfissional.ts` usando tabelas já existentes no PostgreSQL; (3) consumo dos componentes em `src/features/`, upgrade `next@16.4.6` e atualização do baseline da catraca `test:ui`.

**Tech Stack:** Next.js 16.4.6, React 19, TypeScript, Tailwind CSS v4 (tokens de `src/app/globals.css`), Prisma + PostgreSQL, Vitest + Testing Library + `vitest-axe`, Playwright.

**Spec:** `/Users/thyago/Documents/Projects/Fechou/app/docs/superpowers/specs/2026-11-18-design-system-v3-kit-e-dashboards-design.md`

## Global Constraints

- **Assinatura Visual Fintech Clean Editorial:** Ícones de KPI em círculo fino `.icirc` (`36px–40px`, borda `1px solid rgba(26,28,35,0.13)`, SVG `lucide-react` com `strokeWidth={1.8}`); números de destaque sempre em peso leve (`font-weight: 300`, `letter-spacing: -0.04em`, `tabular-nums`) via `<Money>` com `R$` (`0.42em`) e centavos (`0.48em`) menores; divisores internos exclusivamente em fio `0.5px` (`border-hair` / `divide-hair`); no máximo **um** cartão `glass-accent` por tela.
- **Anti-Objetivos Visuais (`AG1`, `AG2`):** Proibido usar emojis em cabeçalhos de KPIs, quadrados coloridos chapados para ícones, números em negrito pesado (`font-weight: 600/700`) em valores monetários de destaque, pílula preta (`#1A1C23`) sobre gráfico claro, linha vermelha de "fixas cobertas" cortando o gráfico de faturamento acumulado, ou repetir `.icirc` nos cabeçalhos dos gráficos grandes inferiores.
- **Catracas Arquiteturais e de UI (`ARCH-001..007`, `UI-001..008`):** Componentes em `src/components/v3/` não podem importar hooks de dados (`UI-008`) nem código de `src/features/`; nenhum arquivo novo ou editado pode ultrapassar 400 linhas (`UI-004`); zero cores hexadecimais literais fora dos tokens (`UI-001`); zero tamanhos `text-[Npx]` fora da escala quando houver token (`UI-002`); zero `box-shadow` arbitrário (`UI-003`).
- **Isolamento do Working Tree:** Preservar intocados os arquivos não commitados pré-existentes (`CLAUDE.md` e `src/modules/catalogo/infrastructure/*`; o backlog de telas está em `docs/product/BACKLOG-TELAS.md`).
- **Economia Iterativa de Testes:** Durante a execução das tarefas intermediárias, rodar apenas testes focais (`npx vitest run <arquivo> --reporter=dot`), `npm run test:arch` e `npm run test:ui`; deixar a bateria completa (integração PostgreSQL e E2E Playwright) para a tarefa final de fechamento.

## Review Focus

1. **Divisão por zero em métricas percentuais e cápsulas (`faturamento === 0`, `atendimentos === 0`, `max === 0`):** Todo componente de gráfico (`AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `CapsuleBarChart`, `ProfessionalPerfCard`, `OccupancyHeatmap`) e toda query de backend devem tratar denominadores zero devolvendo `0` ou `null` sem produzir `NaN` ou `Infinity` no SVG/DOM.
2. **Profissionais sublocadas (`geraFinanceiro === false`, `tipoVinculo === 'sublocada'`) em `Financeiro › Mês`:** Devem aparecer na lista `porProfissional` com `tipoVinculo: 'sublocada'`, `parteDela: faturou` e `ficouComSalao: aluguelMensal`, **sem** somar os seus serviços no `faturamento` bruto próprio do salão.
3. **Clientes novas sem `origem` preenchida (`origem: null` ou `""`):** O agrupamento `clientes.porOrigem` em `visaoGeral` deve normalizar `null`/`""` para `'nao_informada'` e somar 100% das clientes novas do período.
4. **Agendamentos abertos no cálculo de previsão diária da profissional (`ganhosProfissional` com `periodo === 'dia'`):** Se não houver agendamentos abertos restantes no dia, `previstoRestanteHoje` deve ser `0`, `previsaoAteFimDoDia` igual a `total` e `atendimentosTotaisDia` igual a `atendimentos`.
5. **Limite de 400 linhas (`UI-004`) em `kit-demo.tsx` e `aba-visao-geral.tsx`:** A vitrine `/dev/kit` e a tela `Visão Geral` não podem ultrapassar 400 linhas; extrair seções da vitrine para `src/app/dev/kit/kit-sections-blocks.tsx` e `src/app/dev/kit/kit-sections-charts.tsx`.

---

## File Structure Map

### Fase 1 — Design System v3 (`src/components/v3/`) e Vitrine `/dev/kit`
- Create: `src/components/v3/kpi-tile.tsx` — Cartão `KpiTile` + `IconCircle` (`.icirc`) + `DeltaBadge` + adornos (`sparkline`, `capsules`, `ring`, `segments`, `progress`).
- Create: `src/components/v3/earnings-hero-tile.tsx` — Cartão `EarningsHeroTile` (`glass-accent`, barra segmentada e pílulas translúcidas, com suporte a folha sobreposta `SheetOverHero`).
- Create: `src/components/v3/action-button.tsx` — `ActionButton` (`.pbtn` 48px/36px nas variantes `coral`, `purple`, `soft`, `line`, `dark`) + `WhatsAppCircleButton`.
- Create: `src/components/v3/next-client-card.tsx` — `NextClientCard` nos 3 momentos do `kit-01.jpg` (`normal`, `late`, `in_service`).
- Create: `src/components/v3/suggestion-card.tsx` — `SuggestionCard` nas variantes `lavender` e `coral` com potencial em R$ opcional.
- Create: `src/components/v3/grouped-list.tsx` — `GroupedRowList` (`.grp` com fios `0.5px` e estado vazio positivo), `StepTimeline` (`.steps`) e `StatusBanner` (`.ban`).
- Create: `src/components/v3/charts/area-trajectory-chart.tsx` — `AreaTrajectoryChart` (matriz pontilhada, curva atual roxa, curva anterior cinza, tracejado de previsão, pílula lavanda clara no ponto de hoje e tooltip hover/foco).
- Create: `src/components/v3/charts/revenue-split-arc.tsx` — `RevenueSplitArc` (meia-lua 180° com valor líquido central e 3 linhas separadas por fio `0.5px`).
- Create: `src/components/v3/charts/dual-bar-list.tsx` — `DualBarList` (modo duplo para Serviços com pílula lavanda `R$ X salão (Y%)` e barra interna; modo simples para Origem/Despesas).
- Create: `src/components/v3/charts/capsule-bar-chart.tsx` — `CapsuleBarChart` (cápsulas verticais em trilhos translúcidos: modo `paired` para 6 meses de clientes e modo `single` para série diária/semanal).
- Create: `src/components/v3/charts/professional-perf-card.tsx` — `ProfessionalPerfCard` (avatar, nome completo, especialidade, `DeltaBadge`, Faturou/Ticket e 2 anéis `% ocupada` e `% voltam`).
- Create: `src/components/v3/charts/occupancy-heatmap.tsx` — `OccupancyHeatmap` (grade dia × hora com 7 tons `--chart-seq-1..7`, destaque coral na janela ociosa e rodapé com fio `0.5px`).
- Modify: `src/components/v3/index.ts` — Reexportar todos os novos componentes e tipos.
- Create: `src/app/dev/kit/kit-sections-blocks.tsx` — Seção da vitrine `/dev/kit` demonstrando os blocos compostos do `kit-01.jpg`.
- Create: `src/app/dev/kit/kit-sections-charts.tsx` — Seção da vitrine `/dev/kit` demonstrando os gráficos Fintech Clean Editorial.
- Modify: `src/app/dev/kit/kit-demo.tsx` — Integrar `KitSectionsBlocks` e `KitSectionsCharts` mantendo `< 360` linhas.
- Create: `src/components/v3/__tests__/composite-blocks.test.tsx` — Testes unitários e `vitest-axe` dos blocos compostos do `kit-01.jpg`.
- Create: `src/components/v3/__tests__/dashboard-charts.test.tsx` — Testes unitários e `vitest-axe` dos 6 componentes de gráficos.

### Fase 2 — Enriquecimento de Dados Reais no Backend
- Modify: `src/modules/financeiro/application/queries/visao-geral.ts` — Funções puras auxiliares para séries semanais de KPIs, janela ociosa e série mensal de clientes.
- Modify: `src/modules/financeiro/infrastructure/PrismaVisaoGeral.ts` — Enriquecer retorno de `visaoGeral()` com `indicadores.series`, `acumuladoAnterior`, `divisaoReceita`, `servicos[].{liquidoSalao,margemSalaoPct}`, `adicionaisResumo`, `profissionais[].{especialidade,ticketMedio,retornoPct,variacaoPct}`, `clientes.{serieMensal,porOrigem,perdas}`, `despesasPorCategoria` e `janelaOciosa`.
- Modify: `src/modules/financeiro/application/queries/mes-v3.ts` e `src/modules/financeiro/infrastructure/PrismaMesV3.ts` — Incluir profissionais `sublocada` em `porProfissional` com `tipoVinculo` e `ficouComSalao`, além de `margemPct` e `faltaParaCobrirDespesas`.
- Modify: `src/modules/financeiro/application/use-cases/GanhosProfissional.ts` e `src/modules/financeiro/infrastructure/PrismaGanhosProfissional.ts` — Calcular `previstoRestanteHoje`, `previsaoAteFimDoDia` e `atendimentosTotaisDia` para agendamentos abertos do dia.

### Fase 3 — Lapidação das Telas, Next.js 16.4.6 e Portões
- Modify: `src/features/financeiro/visao-geral/api/visao-geral.ts`, `model/visao-geral.ts`, `components/cartoes.tsx`, `screens/aba-visao-geral.tsx` — Consumir os novos campos e componentes de `@/components/v3`.
- Modify: `src/features/financeiro/mes/api/mes.ts` e `screens/aba-mes.tsx` — Aplicar `KpiTile`, `CapsuleBarChart`, DRE com fios `0.5px` e tabela com sublocadas + coluna `Ficou com o salão`.
- Modify: `src/features/financeiro/dia/screens/financeiro-dia.tsx` — Aplicar `KpiTile` com barra de previsto em `Recebido hoje` e fórmula da gaveta em `Dinheiro esperado na gaveta`.
- Modify: `src/features/profissional/api/ganhos-contract.ts`, `screens/inicio-profissional.tsx` e `screens/ganhos-profissional.tsx` — Aplicar `EarningsHeroTile` com previsão real até o fim do dia, `CapsuleBarChart` e separação `Comissões` vs `Gorjetas`.
- Modify: `src/features/clientes/model/clientes-model.ts` e `screens/clientes-computador.tsx` — Calcular `calcularPotencialRetorno(itens)` e exibir o potencial estimado em R$ no card de topo `"Para chamar de volta hoje"`.
- Modify: `package.json` e `package-lock.json` — Atualizar `next` e `eslint-config-next` para `16.4.6`.
- Modify: `src/__tests__/ui/design-system-baseline.json` — Atualizar baseline da catraca `npm run test:ui`.

---

### Task 1: Blocos Compostos de KPI, Hero e Ações (`KpiTile`, `EarningsHeroTile`, `ActionButton`)

**Files:**
- Create: `src/components/v3/kpi-tile.tsx`
- Create: `src/components/v3/earnings-hero-tile.tsx`
- Create: `src/components/v3/action-button.tsx`
- Test: `src/components/v3/__tests__/composite-blocks.test.tsx`

**Interfaces:**
- Consumes: `Money`, `formatBRL` from `src/components/v3/money.tsx`; `Tile` from `src/components/v3/tile.tsx`; `focusRing` from `src/components/v3/focus.ts`.
- Produces:
  - `IconCircle({ children, inverse, className }: { children: React.ReactNode; inverse?: boolean; className?: string })`
  - `DeltaBadge({ value, label, inverse }: { value: number | null; label?: string; inverse?: boolean })`
  - `KpiTile({ icon, label, value, moneyValue, variant, delta, subtitle, visual, className }: KpiTileProps)` where `visual` is `{ kind: 'sparkline'; points: number[] } | { kind: 'capsules'; points: number[] } | { kind: 'ring'; pct: number } | { kind: 'segments'; done: number; total: number } | { kind: 'progress'; currentPct: number; forecastPct?: number; leftLabel?: string; rightLabel?: string }`
  - `EarningsHeroTile({ title, value, doneCount, totalCount, pills, href, onOpenAction, staleLabel, className }: EarningsHeroTileProps)`
  - `ActionButton({ variant, size, icon, children, ...props }: ActionButtonProps)` (`variant?: 'coral' | 'purple' | 'soft' | 'line' | 'dark'`, `size?: 'md' | 'sm'`)
  - `WhatsAppCircleButton({ href, label, onClick }: { href?: string; label?: string; onClick?: () => void })`

- [ ] **Step 1: Write the failing test in `src/components/v3/__tests__/composite-blocks.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { WalletIcon } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'
import { KpiTile } from '../kpi-tile'
import { EarningsHeroTile } from '../earnings-hero-tile'
import { ActionButton, WhatsAppCircleButton } from '../action-button'

describe('KpiTile, EarningsHeroTile e ActionButton', () => {
  it('renderiza KpiTile com círculo .icirc, Money peso leve, DeltaBadge e cápsulas sem violar a11y', async () => {
    const { container } = render(
      <KpiTile
        icon={<WalletIcon />}
        label="Lucro líquido do salão"
        moneyValue={11420}
        delta={18.4}
        subtitle="Margem de 29,7% · fixas cobertas"
        visual={{ kind: 'capsules', points: [2100, 2600, 3100, 3620] }}
      />,
    )
    expect(screen.getByText('Lucro líquido do salão')).toBeInTheDocument()
    expect(screen.getByText('+18,4%')).toBeInTheDocument()
    expect(screen.getByText(/Margem de 29,7%/)).toBeInTheDocument()
    expect((await axe(container)).violations).toEqual([])
  })

  it('renderiza KpiTile accent com barra de progresso realizado + previsão e trata pontos zerados sem NaN', () => {
    const { container } = render(
      <KpiTile
        variant="accent"
        icon={<WalletIcon />}
        label="Faturamento bruto"
        moneyValue={38420}
        delta={12}
        visual={{ kind: 'progress', currentPct: 85, forecastPct: 98, leftLabel: 'Previsto: R$ 44.180', rightLabel: '98% da meta' }}
      />,
    )
    expect(screen.getByText('Previsto: R$ 44.180')).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('renderiza EarningsHeroTile com segmentos e pílulas e ActionButton com WhatsAppCircleButton', async () => {
    const { container } = render(
      <div>
        <EarningsHeroTile
          title="Seus ganhos hoje"
          value={95}
          doneCount={2}
          totalCount={6}
          pills={['2 de 6 atendimentos', 'Até 18h ≈ R$ 220']}
          href="/profissional/ganhos"
        />
        <ActionButton variant="coral">Fechar comanda</ActionButton>
        <WhatsAppCircleButton href="https://wa.me/5511999999999" label="WhatsApp de Carla" />
      </div>,
    )
    expect(screen.getByText('Seus ganhos hoje')).toBeInTheDocument()
    expect(screen.getByText('Até 18h ≈ R$ 220')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fechar comanda' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'WhatsApp de Carla' })).toBeInTheDocument()
    expect((await axe(container)).violations).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/v3/__tests__/composite-blocks.test.tsx --reporter=dot`
Expected: FAIL with module not found `../kpi-tile`.

- [ ] **Step 3: Implement `src/components/v3/kpi-tile.tsx`, `src/components/v3/earnings-hero-tile.tsx`, and `src/components/v3/action-button.tsx`**

- Em `src/components/v3/kpi-tile.tsx`:
  - `IconCircle`: `size-9 rounded-full ring-1 ring-inset` (`inverse ? 'bg-white/18 text-white ring-white/35' : 'bg-tile/75 text-ink ring-ink/13'`) com `[&_svg]:size-[17px] [&_svg]:stroke-[1.8]`.
  - `DeltaBadge`: formata número com vírgula (`+18,4%` / `−4,2%` / `0%`), seta `ArrowUpRightIcon` / `ArrowDownRightIcon`, tons suaves (`bg-green-50 text-green` para positivo, `bg-red-50 text-red` para negativo, `bg-white/22 text-white` quando `inverse`).
  - `KpiTile`: usa `glass-accent text-white` quando `variant === 'accent'` e `Tile` (`variant="glass"`) quando `default`. Suporta os 5 modos de `visual`:
    - `capsules`: 4 trilhos verticais (`w-2 h-10 rounded-full bg-purple/12 flex items-end overflow-hidden`) com preenchimento proporcional ao máximo (`Math.max(...points, 1)`), última cápsula em `bg-purple-d`.
    - `ring`: SVG circular `42x42` com trilha `var(--purple-100)` e arco `var(--purple-d)` (`strokeLinecap="round"`).
    - `segments`: `total` barras horizontais (`h-1.5 flex-1 rounded-full`), as primeiras `done` em `bg-purple-d`.
    - `sparkline`: SVG de borda a borda na base (`h-8 w-full`) com curva suave Catmull-Rom → Bézier (`stroke="var(--purple-d)"`, área `fill="var(--purple-50)"`).
    - `progress`: trilha horizontal com barra sólida (`currentPct`) + faixa prevista (`forecastPct`) e linha de legenda abaixo.
- Em `src/components/v3/earnings-hero-tile.tsx`:
  - Cartão `glass-accent rounded-hero p-5 text-white shadow-lift` com cabeçalho (`title` + link/botão circular `ArrowUpRightIcon`), valor com `<Money value={value} className="text-hero font-light" />`, barra segmentada de `totalCount` passos (`doneCount` ativos em `bg-white`, restantes em `bg-white/25`) e lista de `pills` (`rounded-full bg-white/18 px-3 py-1 text-label font-medium ring-1 ring-inset ring-white/30`).
- Em `src/components/v3/action-button.tsx`:
  - `ActionButton`: botão pílula (`rounded-full font-semibold transition-all`, `size === 'sm' ? 'min-h-9 px-3.5 text-label' : 'min-h-12 px-5 text-button'`) nas 5 variantes do `kit-01.jpg` (`coral`: `bg-action-coral text-white shadow-coral`, `purple`: `bg-purple text-white shadow-purple`, `soft`: `bg-purple-50 text-purple-d`, `line`: `bg-tile/80 text-ink ring-1 ring-inset ring-ink/14`, `dark`: `bg-ink text-white`).
  - `WhatsAppCircleButton`: botão/link circular `size-11 rounded-full bg-green-50 text-green grid place-items-center`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/v3/__tests__/composite-blocks.test.tsx --reporter=dot`
Expected: PASS (3 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/v3/kpi-tile.tsx src/components/v3/earnings-hero-tile.tsx src/components/v3/action-button.tsx src/components/v3/__tests__/composite-blocks.test.tsx
git commit -m "feat(ui-v3): add KpiTile, EarningsHeroTile and ActionButton to v3 kit"
```

---

### Task 2: Blocos Compostos Operacionais (`NextClientCard`, `SuggestionCard`, `GroupedRowList`, `StepTimeline`, `StatusBanner`)

**Files:**
- Create: `src/components/v3/next-client-card.tsx`
- Create: `src/components/v3/suggestion-card.tsx`
- Create: `src/components/v3/grouped-list.tsx`
- Modify: `src/components/v3/__tests__/composite-blocks.test.tsx`

**Interfaces:**
- Consumes: `Avatar` from `src/components/v3/avatar.tsx`; `Money`, `formatBRL` from `src/components/v3/money.tsx`; `ActionButton`, `WhatsAppCircleButton` from `src/components/v3/action-button.tsx`; `Tile` from `src/components/v3/tile.tsx`.
- Produces:
  - `NextClientCard({ state, timeBadge, clientName, scheduleLabel, items, note, careAlert, progressPct, startLabel, endLabel, impactNotice, whatsappHref, onPrimaryAction, primaryActionLabel, onSecondaryAction, secondaryActionLabel }: NextClientCardProps)` where `state: 'normal' | 'late' | 'in_service'`
  - `SuggestionCard({ tone, tag, title, description, potentialValue, footerLabel, onAction }: SuggestionCardProps)` where `tone: 'lavender' | 'coral'`
  - `GroupedRowList({ rows, emptyTitle, emptySubtitle }: GroupedRowListProps)`
  - `StepTimeline({ steps }: { steps: Array<{ id: string; title: string; subtitle?: string; status: 'done' | 'current' | 'pending' | 'unsure' }> })`
  - `StatusBanner({ tone, title, description, actionLabel, onAction }: StatusBannerProps)` where `tone: 'warn' | 'ok'`

- [ ] **Step 1: Add failing tests for `NextClientCard`, `SuggestionCard`, `GroupedRowList`, `StepTimeline`, and `StatusBanner` in `src/components/v3/__tests__/composite-blocks.test.tsx`**

```tsx
import { NextClientCard } from '../next-client-card'
import { SuggestionCard } from '../suggestion-card'
import { GroupedRowList, StepTimeline, StatusBanner } from '../grouped-list'

describe('Blocos operacionais kit-01', () => {
  it('renderiza NextClientCard nos estados normal, late e in_service com fios 0.5px', () => {
    const { rerender } = render(
      <NextClientCard
        state="normal"
        timeBadge="em 10 min"
        clientName="Carla Mendes"
        scheduleLabel="10:30 – 12:00 · 9ª visita"
        items={[{ label: 'Coloração raiz', value: 170 }, { label: 'Hidratação', value: 30 }]}
        note="6.0 + 6.35 (20 vol, 35 min)"
        careAlert="Sensibilidade a amônia"
        whatsappHref="https://wa.me/5511999999999"
        primaryActionLabel="Chegou · começar"
      />,
    )
    expect(screen.getByText('Carla Mendes')).toBeInTheDocument()
    expect(screen.getByText('Coloração raiz')).toBeInTheDocument()
    expect(screen.getByText(/Sensibilidade a amônia/)).toBeInTheDocument()

    rerender(
      <NextClientCard
        state="late"
        timeBadge="+ 15 min de atraso"
        clientName="Carla Mendes"
        scheduleLabel="10:30 – 12:00"
        items={[{ label: 'Coloração raiz' }]}
        primaryActionLabel="Chegou"
        secondaryActionLabel="Não veio"
      />,
    )
    expect(screen.getByText('+ 15 min de atraso')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Não veio' })).toBeInTheDocument()

    rerender(
      <NextClientCard
        state="in_service"
        timeBadge="agora"
        clientName="Carla Mendes"
        scheduleLabel="Coloração + Hidratação"
        items={[]}
        progressPct={65}
        startLabel="começou 10:35"
        endLabel="termina ≈ 12:05"
        impactNotice="Começou 10 min depois. Seu almoço das 12:00 fica 15 min mais curto."
        primaryActionLabel="Fechar comanda"
      />,
    )
    expect(screen.getByText('Fechar comanda')).toBeInTheDocument()
  })

  it('renderiza SuggestionCard, GroupedRowList, StepTimeline e StatusBanner sem violar a11y', async () => {
    const { container } = render(
      <div>
        <SuggestionCard
          tone="coral"
          tag="Cliente sumida"
          title="Paula e mais 3 passaram de 60 dias"
          description="Elas costumam voltar a cada 40 dias."
          potentialValue={640}
          footerLabel="Ver lista para chamar"
        />
        <GroupedRowList
          rows={[
            { id: '1', tone: 'warn', title: '2 comandas abertas', subtitle: 'Beatriz · R$ 340', actionLabel: 'Fechar' },
          ]}
        />
        <StepTimeline
          steps={[
            { id: 's1', title: 'Comanda fechada', subtitle: 'Pix · R$ 190,00', status: 'done' },
            { id: 's2', title: 'Sua parte separada', subtitle: 'R$ 95,00', status: 'current' },
          ]}
        />
        <StatusBanner
          tone="warn"
          title="1 fechamento sem confirmação"
          description="Marina Alves · Coloração · R$ 190"
          actionLabel="Verificar"
        />
      </div>,
    )
    expect(screen.getByText('Paula e mais 3 passaram de 60 dias')).toBeInTheDocument()
    expect(screen.getByText('2 comandas abertas')).toBeInTheDocument()
    expect(screen.getByText('Sua parte separada')).toBeInTheDocument()
    expect(screen.getByText('1 fechamento sem confirmação')).toBeInTheDocument()
    expect((await axe(container)).violations).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/v3/__tests__/composite-blocks.test.tsx --reporter=dot`
Expected: FAIL with module not found `../next-client-card`.

- [ ] **Step 3: Implement `src/components/v3/next-client-card.tsx`, `src/components/v3/suggestion-card.tsx`, and `src/components/v3/grouped-list.tsx`**

- Em `src/components/v3/next-client-card.tsx`: implementar os 3 estados do `kit-01.jpg` (`normal`, `late`, `in_service`) usando `Tile`, `Avatar`, divisores `divide-y divide-hair`, nota técnica com `QuoteIcon`, alerta de cuidado âmbar com `TriangleAlertIcon`, barra de progresso no modo `in_service` e `ActionButton` (`purple` em `normal`/`late`, `coral` em `in_service` para `Fechar comanda`).
- Em `src/components/v3/suggestion-card.tsx`: implementar o cartão `.sug` nas variantes `lavender` (`bg-purple-50/75 ring-purple-100`) e `coral` (`bg-coral-50/75 ring-coral/25`), exibindo pílula de potencial (`formatBRL(potentialValue)`) quando `potentialValue` for informado, e rodapé com botão circular `ArrowUpRightIcon`.
- Em `src/components/v3/grouped-list.tsx`: implementar `GroupedRowList` (com suporte ao estado vazio positivo `"Tudo em dia"`), `StepTimeline` (estados `done`, `current`, `pending`, `unsure`) e `StatusBanner` (vidro neutro com círculo de ícone colorido `warn` ou `ok`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/v3/__tests__/composite-blocks.test.tsx --reporter=dot`
Expected: PASS (5 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/v3/next-client-card.tsx src/components/v3/suggestion-card.tsx src/components/v3/grouped-list.tsx src/components/v3/__tests__/composite-blocks.test.tsx
git commit -m "feat(ui-v3): add NextClientCard, SuggestionCard, GroupedRowList, StepTimeline and StatusBanner"
```

---

### Task 3: Gráficos Principais (`AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`)

**Files:**
- Create: `src/components/v3/charts/area-trajectory-chart.tsx`
- Create: `src/components/v3/charts/revenue-split-arc.tsx`
- Create: `src/components/v3/charts/dual-bar-list.tsx`
- Test: `src/components/v3/__tests__/dashboard-charts.test.tsx`

**Interfaces:**
- Consumes: `Money`, `formatBRL` from `src/components/v3/money.tsx`; `DeltaBadge` from `src/components/v3/kpi-tile.tsx`.
- Produces:
  - `AreaTrajectoryChart({ current, forecast, previous, totalDays, todayBadgeLabel, emptyMessage }: AreaTrajectoryChartProps)` where `current: Array<{ day: number; value: number; dateLabel?: string }>`, `forecast?: Array<{ day: number; value: number }>`, `previous?: Array<{ day: number; value: number }>`
  - `RevenueSplitArc({ netValue, marginPct, grossValue, items }: RevenueSplitArcProps)` where `items: Array<{ id: string; label: string; value: number; pct: number; tone: 'purple-light' | 'coral' | 'purple-dark' }>`
  - `DualBarList({ items, footerLeft, footerRight, emptyMessage }: DualBarListProps)` where `items: Array<{ id: string; label: string; subtitle?: string; grossValue: number; formattedGross: string; netSalonValue?: number; netSalonLabel?: string; sharePct?: number; tone?: 'purple' | 'coral' | 'amber' }>`

- [ ] **Step 1: Write the failing test in `src/components/v3/__tests__/dashboard-charts.test.tsx`**

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'
import { AreaTrajectoryChart } from '../charts/area-trajectory-chart'
import { RevenueSplitArc } from '../charts/revenue-split-arc'
import { DualBarList } from '../charts/dual-bar-list'

describe('Gráficos Fintech Clean Editorial (Parte 1)', () => {
  it('renderiza AreaTrajectoryChart com matriz pontilhada, pílula lavanda (nunca preta) e tooltip sob hover', async () => {
    const { container } = render(
      <AreaTrajectoryChart
        totalDays={30}
        current={[
          { day: 1, value: 1200, dateLabel: '01 out' },
          { day: 15, value: 21400, dateLabel: '15 out' },
          { day: 24, value: 38420, dateLabel: '24 out' },
        ]}
        forecast={[
          { day: 24, value: 38420 },
          { day: 30, value: 44180 },
        ]}
        previous={[
          { day: 1, value: 1000 },
          { day: 15, value: 19200 },
          { day: 24, value: 34300 },
          { day: 30, value: 41200 },
        ]}
        todayBadgeLabel="R$ 38.420"
      />,
    )
    expect(screen.getByText('R$ 38.420')).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('#1A1C23')
    expect(container.innerHTML).not.toContain('fixas cobertas')
    const trigger = screen.getByRole('button', { name: /24 out/i })
    fireEvent.focus(trigger)
    expect(screen.getByRole('tooltip')).toHaveTextContent(/38\.420/)
    expect((await axe(container)).violations).toEqual([])
  })

  it('renderiza RevenueSplitArc com valor central e 3 linhas separadas por fio 0.5px, tratando grossValue=0 sem NaN', () => {
    const { container, rerender } = render(
      <RevenueSplitArc
        netValue={11420}
        marginPct={29.7}
        grossValue={38420}
        items={[
          { id: 'eq', label: 'Equipe e comissões', value: 17150, pct: 44.6, tone: 'purple-light' },
          { id: 'de', label: 'Despesas fixas + variáveis', value: 9850, pct: 25.6, tone: 'coral' },
          { id: 'lu', label: 'Lucro líquido do salão', value: 11420, pct: 29.7, tone: 'purple-dark' },
        ]}
      />,
    )
    expect(screen.getByText('Equipe e comissões')).toBeInTheDocument()
    expect(screen.getByText(/29,7%/)).toBeInTheDocument()
    rerender(<RevenueSplitArc netValue={0} marginPct={0} grossValue={0} items={[]} />)
    expect(container.innerHTML).not.toContain('NaN')
  })

  it('renderiza DualBarList com pílula lavanda do ganho líquido do salão por serviço', () => {
    render(
      <DualBarList
        items={[
          {
            id: 's1',
            label: 'Mechas + tonalização',
            subtitle: '34 atend.',
            grossValue: 9860,
            formattedGross: 'R$ 9.860',
            netSalonValue: 2960,
            netSalonLabel: 'R$ 2.960 salão (30%)',
          },
        ]}
        footerLeft="Adicionais vendidos em 22% dos atendimentos"
        footerRight="R$ 3.680"
      />,
    )
    expect(screen.getByText('Mechas + tonalização')).toBeInTheDocument()
    expect(screen.getByText('R$ 2.960 salão (30%)')).toBeInTheDocument()
    expect(screen.getByText('R$ 9.860')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/v3/__tests__/dashboard-charts.test.tsx --reporter=dot`
Expected: FAIL with module not found `../charts/area-trajectory-chart`.

- [ ] **Step 3: Implement `area-trajectory-chart.tsx`, `revenue-split-arc.tsx`, and `dual-bar-list.tsx`**

- Em `src/components/v3/charts/area-trajectory-chart.tsx`:
  - SVG responsivo (`viewBox="0 0 620 220"`) com `<pattern id="dot-matrix">` pontilhado sutil (`r="1" fill="rgba(26,28,35,0.10)"`).
  - Curva `previous` em cinza contínuo fino (`stroke="var(--ink-3)" strokeOpacity="0.45" strokeWidth="1.5"`).
  - Curva `current` com degradê vertical roxo (`var(--purple-d)`) e linha `stroke="var(--purple-d)" strokeWidth="2.5"`.
  - Curva `forecast` tracejada (`strokeDasharray="4 4" stroke="var(--purple)"`).
  - No último ponto de `current` (hoje): círculo com halo branco/roxo + pílula lavanda clara (`fill="var(--purple-50)" stroke="var(--purple-100)"` e texto em `fill="var(--purple-d)"` — sem pílula preta e sem linha de custos fixos).
  - Pontos interativos acessíveis por teclado/mouse (`role="button"`, `tabIndex={0}`) que exibem `role="tooltip"` com o valor acumulado e a comparação com o período anterior no mesmo dia.
- Em `src/components/v3/charts/revenue-split-arc.tsx`:
  - SVG meia-lua (`180°`, `viewBox="0 0 220 120"`) com 3 arcos proporcionais (`strokeLinecap="round"`, `strokeWidth="14"`) e `<Money value={netValue} />` centralizado + subtítulo `margem líquida (X%)`.
  - Abaixo do arco: `<dl className="mt-3 divide-y divide-hair border-t border-hair">` com as 3 linhas sem caixas cinzas.
- Em `src/components/v3/charts/dual-bar-list.tsx`:
  - Para cada item: cabeçalho com `label`, `subtitle`, pílula lavanda opcional `netSalonLabel` (`rounded-full bg-purple-50 px-2 py-0.5 text-micro font-semibold text-purple-d ring-1 ring-inset ring-purple-100`) e `formattedGross`.
  - Trilho `h-2 rounded-full bg-ink/6` contendo a barra bruta (`bg-purple-100`) e, quando `netSalonValue` existir, a barra líquida interna (`bg-purple-d`).
  - Rodapé opcional separado por `border-t border-hair pt-3`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/v3/__tests__/dashboard-charts.test.tsx --reporter=dot`
Expected: PASS (3 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/v3/charts/area-trajectory-chart.tsx src/components/v3/charts/revenue-split-arc.tsx src/components/v3/charts/dual-bar-list.tsx src/components/v3/__tests__/dashboard-charts.test.tsx
git commit -m "feat(ui-v3): add AreaTrajectoryChart, RevenueSplitArc and DualBarList"
```

---

### Task 4: Gráficos de Cápsulas, Equipe e Mapa de Ocupação (`CapsuleBarChart`, `ProfessionalPerfCard`, `OccupancyHeatmap`)

**Files:**
- Create: `src/components/v3/charts/capsule-bar-chart.tsx`
- Create: `src/components/v3/charts/professional-perf-card.tsx`
- Create: `src/components/v3/charts/occupancy-heatmap.tsx`
- Modify: `src/components/v3/__tests__/dashboard-charts.test.tsx`

**Interfaces:**
- Consumes: `Avatar` from `src/components/v3/avatar.tsx`; `DeltaBadge` from `src/components/v3/kpi-tile.tsx`; `formatBRL` from `src/components/v3/money.tsx`.
- Produces:
  - `CapsuleBarChart({ mode, items, height, valueFormatter }: CapsuleBarChartProps)` where `mode: 'single' | 'paired'` and `items: Array<{ id: string; label: string; primaryValue: number; secondaryValue?: number; active?: boolean; future?: boolean; tooltip?: string }>`
  - `ProfessionalPerfCard({ name, specialty, deltaPct, revenueFormatted, ticketFormatted, occupancyPct, returnPct }: ProfessionalPerfCardProps)`
  - `OccupancyHeatmap({ days, hours, getValue, maxPct, idleWindow, onAction, actionLabel }: OccupancyHeatmapProps)`

- [ ] **Step 1: Add failing tests for `CapsuleBarChart`, `ProfessionalPerfCard`, and `OccupancyHeatmap` in `src/components/v3/__tests__/dashboard-charts.test.tsx`**

```tsx
import { CapsuleBarChart } from '../charts/capsule-bar-chart'
import { ProfessionalPerfCard } from '../charts/professional-perf-card'
import { OccupancyHeatmap } from '../charts/occupancy-heatmap'

describe('Gráficos Fintech Clean Editorial (Parte 2)', () => {
  it('renderiza CapsuleBarChart nos modos paired (6 meses) e single (30 dias) com cápsulas em trilho', () => {
    const { rerender } = render(
      <CapsuleBarChart
        mode="paired"
        items={[
          { id: 'set', label: 'Set', primaryValue: 130, secondaryValue: 32 },
          { id: 'out', label: 'Out', primaryValue: 142, secondaryValue: 38, active: true },
        ]}
      />,
    )
    expect(screen.getByText('Out')).toBeInTheDocument()

    rerender(
      <CapsuleBarChart
        mode="single"
        items={[
          { id: '01', label: '1', primaryValue: 900 },
          { id: '24', label: '24', primaryValue: 1850, active: true },
        ]}
      />,
    )
    expect(screen.getByText('24')).toBeInTheDocument()
  })

  it('renderiza ProfessionalPerfCard com nome completo, especialidade e 2 anéis (% ocupada e % voltam)', () => {
    render(
      <ProfessionalPerfCard
        name="Bruna Alves"
        specialty="Colorista"
        deltaPct={14}
        revenueFormatted="R$ 14.820"
        ticketFormatted="R$ 239"
        occupancyPct={84}
        returnPct={79}
      />,
    )
    expect(screen.getByText('Bruna Alves')).toBeInTheDocument()
    expect(screen.getByText('Colorista')).toBeInTheDocument()
    expect(screen.getByText('84%')).toBeInTheDocument()
    expect(screen.getByText('79%')).toBeInTheDocument()
  })

  it('renderiza OccupancyHeatmap com janela ociosa destacada em coral e rodapé de ação', async () => {
    const { container } = render(
      <OccupancyHeatmap
        days={[{ dia: 2, nome: 'ter' }, { dia: 3, nome: 'qua' }]}
        hours={[9, 10, 14, 15]}
        maxPct={90}
        getValue={(d, h) => (h >= 14 ? 32 : 80)}
        idleWindow={{ label: 'Terça e Quarta · 14h às 17h (32% ocupada)', potentialFormatted: '+R$ 2.400/mês' }}
        actionLabel="Criar campanha →"
      />,
    )
    expect(screen.getByText(/Terça e Quarta · 14h às 17h/)).toBeInTheDocument()
    expect(screen.getByText('+R$ 2.400/mês')).toBeInTheDocument()
    expect((await axe(container)).violations).toEqual([])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/v3/__tests__/dashboard-charts.test.tsx --reporter=dot`
Expected: FAIL with module not found `../charts/capsule-bar-chart`.

- [ ] **Step 3: Implement `capsule-bar-chart.tsx`, `professional-perf-card.tsx`, and `occupancy-heatmap.tsx`**

- Em `src/components/v3/charts/capsule-bar-chart.tsx`:
  - Cápsulas verticais arredondadas dentro de trilhos translúcidos (`rounded-full bg-purple/9 flex items-end overflow-hidden p-[1px]`), onde `paired` renderiza duas cápsulas lado a lado por item (`primaryValue` em roxo e `secondaryValue` em coral) e `single` renderiza uma cápsula por item (destacando `active` em `bg-purple-d` com halo suave). Inclui `<table>` `sr-only` para leitores de tela.
- Em `src/components/v3/charts/professional-perf-card.tsx`:
  - Cartão `rounded-card bg-tile/75 p-3.5 ring-1 ring-inset ring-ink/8` com `Avatar`, nome completo sem `truncate` (`leading-snug`), `specialty`, `DeltaBadge`, grade 2 colunas (`Faturou` e `Ticket`) e, abaixo de `border-t border-hair pt-2.5`, os 2 anéis SVG (`% ocupada` em `var(--purple-d)` e `% voltam` em `var(--purple)`).
- Em `src/components/v3/charts/occupancy-heatmap.tsx`:
  - Grade CSS responsiva com as colunas de horas e linhas de dias, usando os tokens `var(--chart-seq-1..7)` proporcionalmente a `maxPct`, contorno coral (`ring-1.5 ring-coral-d`) nas células ociosas e rodapé com `border-t border-hair pt-3` exibindo `idleWindow` + botão `actionLabel`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/v3/__tests__/dashboard-charts.test.tsx --reporter=dot`
Expected: PASS (6 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/v3/charts/capsule-bar-chart.tsx src/components/v3/charts/professional-perf-card.tsx src/components/v3/charts/occupancy-heatmap.tsx src/components/v3/__tests__/dashboard-charts.test.tsx
git commit -m "feat(ui-v3): add CapsuleBarChart, ProfessionalPerfCard and OccupancyHeatmap"
```

---

### Task 5: Exportação em `src/components/v3/index.ts` e Vitrine Completa `/dev/kit`

**Files:**
- Modify: `src/components/v3/index.ts`
- Create: `src/app/dev/kit/kit-sections-blocks.tsx`
- Create: `src/app/dev/kit/kit-sections-charts.tsx`
- Modify: `src/app/dev/kit/kit-demo.tsx`
- Modify: `src/app/dev/kit/__tests__/kit-page.test.tsx`

**Interfaces:**
- Consumes: Todos os componentes criados nas Tasks 1–4.
- Produces: Barrel `src/components/v3/index.ts` completo e vitrine `/dev/kit` exibindo todas as seções atômicas, blocos do `kit-01.jpg` e gráficos Fintech Clean Editorial, cada arquivo com `< 350` linhas (`UI-004`).

- [ ] **Step 1: Update `src/app/dev/kit/__tests__/kit-page.test.tsx` with assertions for the new `/dev/kit` sections**

Read `src/app/dev/kit/__tests__/kit-page.test.tsx` first, then add assertions checking that `/dev/kit` renders the new section headings:
- `"Blocos compostos do produto"` (`NextClientCard`, `SuggestionCard`, `GroupedRowList`, `StepTimeline`, `StatusBanner`, `EarningsHeroTile`, `ActionButton`)
- `"Dashboards & Gráficos (Fintech Clean Editorial)"` (`KpiTile`, `AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `CapsuleBarChart`, `ProfessionalPerfCard`, `OccupancyHeatmap`)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/app/dev/kit/__tests__/kit-page.test.tsx --reporter=dot`
Expected: FAIL because `KitDemo` does not yet render those sections.

- [ ] **Step 3: Export all components from `src/components/v3/index.ts` and implement `kit-sections-blocks.tsx`, `kit-sections-charts.tsx`, and `kit-demo.tsx`**

- Atualizar `src/components/v3/index.ts` reexportando `KpiTile`, `IconCircle`, `DeltaBadge`, `EarningsHeroTile`, `ActionButton`, `WhatsAppCircleButton`, `NextClientCard`, `SuggestionCard`, `GroupedRowList`, `StepTimeline`, `StatusBanner`, `AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `CapsuleBarChart`, `ProfessionalPerfCard` e `OccupancyHeatmap`.
- Criar `src/app/dev/kit/kit-sections-blocks.tsx` (< 240 linhas) com todos os blocos compostos do `kit-01.jpg`.
- Criar `src/app/dev/kit/kit-sections-charts.tsx` (< 240 linhas) com todos os KPIs e gráficos da linguagem Fintech Clean Editorial.
- Importar e renderizar `<KitSectionsBlocks />` e `<KitSectionsCharts />` dentro de `src/app/dev/kit/kit-demo.tsx`.

- [ ] **Step 4: Run focal tests and architecture/UI gates**

Run: `npx vitest run src/app/dev/kit/__tests__/kit-page.test.tsx src/components/v3/__tests__/composite-blocks.test.tsx src/components/v3/__tests__/dashboard-charts.test.tsx --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/v3/index.ts src/app/dev/kit/kit-sections-blocks.tsx src/app/dev/kit/kit-sections-charts.tsx src/app/dev/kit/kit-demo.tsx src/app/dev/kit/__tests__/kit-page.test.tsx
git commit -m "feat(dev-kit): showcase full kit-01 blocks and fintech editorial charts in /dev/kit"
```

---

### Task 6: Enriquecimento Real do Backend — `Visão Geral` (`visao-geral.ts` e `PrismaVisaoGeral.ts`)

**Files:**
- Modify: `src/modules/financeiro/application/queries/visao-geral.ts`
- Modify: `src/modules/financeiro/infrastructure/PrismaVisaoGeral.ts`
- Test: `src/modules/financeiro/application/__tests__/visao-geral.test.ts`

**Interfaces:**
- Consumes: `ocupacaoFinanceira` from `@/modules/agenda`; `retention` from `@/modules/clientes`; `consultarMesNaTransacao` from `./PrismaMesV3`.
- Produces:
  - Funções puras em `src/modules/financeiro/application/queries/visao-geral.ts`:
    - `seriesSemanaisPeriodo(de: string, ate: string, dailyReais: Record<string, number>): number[]` (4 fatias do período)
    - `calcularJanelaOciosa(porHora: Array<{ diaSemana: number; hora: number; pct: number }>, ticketMedioReais: number): { rotulo: string; ocupacaoPct: number; potencialReais: number } | null`
    - `agruparOrigensClientes(origens: Array<string | null | undefined>): Array<{ origem: string; quantidade: number; pct: number }>`
  - Payload enriquecido de `visaoGeral(ctx, periodo, ref, now)` em `PrismaVisaoGeral.ts` (mantendo 100% de retrocompatibilidade com os campos atuais e adicionando):
    - `indicadores.series`: `{ resultado: number[]; ticketMedio: number[]; retorno: number[] }`
    - `indicadores.retornoPct`: `number`
    - `indicadores.horasLivresRestantes`: `number`
    - `acumuladoAnterior`: `Array<{ data: string; realizado: number | null }>`
    - `divisaoReceita`: `{ faturamentoBruto: number; comissoesEquipe: number; aluguelSublocadas: number; despesasFixas: number; despesasVariaveis: number; resultadoSalao: number; margemPct: number }`
    - `servicos[]`: cada item ganha `liquidoSalao: number` e `margemSalaoPct: number`
    - `adicionaisResumo`: `{ percentualAtendimentos: number; faturamentoTotal: number }`
    - `profissionais[]`: cada item ganha `especialidade: string | null`, `ticketMedio: number`, `retornoPct: number`, `variacaoPct: number | null`
    - `clientes`: ganha `serieMensal: Array<{ mes: string; recorrentes: number; novas: number }>`, `porOrigem: Array<{ origem: string; quantidade: number; pct: number }>`, `perdas: { faltasQtd: number; faltasValor: number; canceladosQtd: number; canceladosValor: number; clientesReincidentesQtd: number; faltasReincidentesQtd: number }`
    - `despesasPorCategoria`: `Array<{ categoria: string; tipo: string; valor: number; pct: number }>`
    - `janelaOciosa`: `{ rotulo: string; ocupacaoPct: number; potencialReais: number } | null`

- [ ] **Step 1: Add failing unit tests in `src/modules/financeiro/application/__tests__/visao-geral.test.ts`**

Read `src/modules/financeiro/application/__tests__/visao-geral.test.ts` and add tests for:
- `seriesSemanaisPeriodo`: divide um intervalo em 4 blocos e soma valores diários;
- `agruparOrigensClientes`: normaliza `null` e `""` para `'nao_informada'` e calcula `pct` somando 100% (e retorna `[]` quando vazio sem `NaN`);
- `calcularJanelaOciosa`: identifica o bloco dia/hora de menor ocupação e estima `potencialReais`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/modules/financeiro/application/__tests__/visao-geral.test.ts --reporter=dot`
Expected: FAIL with exported functions not found.

- [ ] **Step 3: Implement the pure functions in `src/modules/financeiro/application/queries/visao-geral.ts` and enrich `src/modules/financeiro/infrastructure/PrismaVisaoGeral.ts`**

- Em `src/modules/financeiro/application/queries/visao-geral.ts`: implementar `seriesSemanaisPeriodo`, `agruparOrigensClientes` e `calcularJanelaOciosa`.
- Em `src/modules/financeiro/infrastructure/PrismaVisaoGeral.ts`:
  - Expandir os `select` existentes na transação `Serializable`:
    - Em `pagamentos`: incluir `agendamento.adicionais: { select: { precoAplicado: true } }` e `agendamento.profissional: { select: { id: true, nome: true, especialidade: true } }`.
    - Em `clientes`: incluir `origem: true` e nos `agendamentos` da cliente incluir `servico: { select: { precoBase: true } }`.
    - Consultar também `tx.despesa.findMany({ where: { salonId: ctx.salonId, competencia: { in: mesesAtuais } }, select: { categoria: true, tipo: true, valorCentavos: true } })`.
  - Calcular `liquidoSalao` por serviço subtraindo a comissão de `ledger` daquele `agendamentoId`; calcular `divisaoReceita`, `acumuladoAnterior`, `clientes.serieMensal` (últimos 6 meses civis até `w.ate.slice(0, 7)`), `clientes.porOrigem`, `clientes.perdas`, `despesasPorCategoria` e `janelaOciosa`.

- [ ] **Step 4: Run unit tests and architecture check**

Run: `npx vitest run src/modules/financeiro/application/__tests__/visao-geral.test.ts --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/financeiro/application/queries/visao-geral.ts src/modules/financeiro/infrastructure/PrismaVisaoGeral.ts src/modules/financeiro/application/__tests__/visao-geral.test.ts
git commit -m "feat(financeiro-be): enrich visaoGeral query with real revenue split, net service margin, client origins and losses"
```

---

### Task 7: Enriquecimento Real do Backend — `Financeiro › Mês` e `Ganhos da Profissional`

**Files:**
- Modify: `src/modules/financeiro/application/queries/mes-v3.ts`
- Modify: `src/modules/financeiro/infrastructure/PrismaMesV3.ts`
- Modify: `src/modules/financeiro/application/use-cases/GanhosProfissional.ts`
- Modify: `src/modules/financeiro/infrastructure/PrismaGanhosProfissional.ts`
- Test: `src/modules/financeiro/application/__tests__/mes-v3.test.ts`
- Test: `src/modules/financeiro/application/__tests__/ganhos-profissional.test.ts`

**Interfaces:**
- Consumes: `centavos`, `reais` from `src/modules/financeiro/application/use-cases/CaixaV3.ts`.
- Produces:
  - Em `montarMes(mes, d)` (`mes-v3.ts`):
    - Aceita `pagamentosSublocadas?: Array<{ data: string; servicos: number; profissional: { id: string; nome: string; aluguelMensal: number } }>` e `sublocadasAtivas?: Array<{ id: string; nome: string; aluguelMensal: number }>`.
    - Cada item de `porProfissional` passa a incluir `tipoVinculo: 'comissionada' | 'sublocada'` e `ficouComSalao: number` (`reais(f - centavos(parteDela))` para comissionadas; `aluguelMensal` para sublocadas, com `parteDela: faturou`). Os atendimentos de sublocadas **não** alteram `faturamento` bruto próprio do salão.
    - O retorno do mês inclui `margemPct: number` (`faturamento > 0 ? Math.round(resultadoCentavos * 1000 / faturamento) / 10 : 0`) e `faltaParaCobrirDespesas: number` (`resultadoCentavos < 0 ? reais(-resultadoCentavos) : 0`).
  - Em `ganhosProfissional(ctx, periodo, ref)` (`PrismaGanhosProfissional.ts` / `GanhosProfissional.ts`):
    - Retorna `previstoRestanteHoje?: number`, `previsaoAteFimDoDia?: number` e `atendimentosTotaisDia?: number` calculados sobre os agendamentos abertos da profissional no dia (`status in ['agendado', 'confirmado', 'em_atendimento', 'em_andamento']`).

- [ ] **Step 1: Add failing tests in `src/modules/financeiro/application/__tests__/mes-v3.test.ts` and `src/modules/financeiro/application/__tests__/ganhos-profissional.test.ts`**

Read both existing test files and add:
- Em `mes-v3.test.ts`: teste verificando que uma profissional sublocada (`aluguelMensal: 1300`) aparece em `porProfissional` com `tipoVinculo: 'sublocada'`, `ficouComSalao: 1300`, `parteDela: faturou`, sem somar o `faturou` dela no `faturamento` bruto do salão, e que `margemPct` e `faltaParaCobrirDespesas` são calculados corretamente.
- Em `ganhos-profissional.test.ts`: teste para `calcularPrevisaoHoje(totalConcluido, concluidosCount, abertos)` garantindo que agendamentos abertos somam a comissão prevista e que lista vazia retorna `previstoRestanteHoje: 0`, `previsaoAteFimDoDia: totalConcluido`, `atendimentosTotaisDia: concluidosCount`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/modules/financeiro/application/__tests__/mes-v3.test.ts src/modules/financeiro/application/__tests__/ganhos-profissional.test.ts --reporter=dot`
Expected: FAIL.

- [ ] **Step 3: Implement the enrichments in `mes-v3.ts`, `PrismaMesV3.ts`, `GanhosProfissional.ts`, and `PrismaGanhosProfissional.ts`**

- Em `mes-v3.ts` e `PrismaMesV3.ts`:
  - Em `PrismaMesV3.ts`: na query `rents` (`tx.profissional.findMany({ where: { salonId, ativo: true, tipoVinculo: 'sublocada' } })`), selecionar `{ id: true, nome: true, aluguelMensal: true }` e buscar também os pagamentos finalizados de sublocadas no mês (`geraFinanceiro: false`), passando `sublocadasAtivas` e `pagamentosSublocadas` para `montarMes`.
  - Em `montarMes`: adicionar `tipoVinculo: 'comissionada' as const` e `ficouComSalao: reais(f - centavos(parteDela))` para as profissionais comissionadas, anexar as sublocadas com `tipoVinculo: 'sublocada' as const`, `parteDela: reais(fSub)` e `ficouComSalao: reais(centavos(sub.aluguelMensal))`, e devolver `margemPct` e `faltaParaCobrirDespesas`.
- Em `GanhosProfissional.ts` e `PrismaGanhosProfissional.ts`:
  - Exportar função pura `calcularPrevisaoHoje(totalRealizado: number, atendimentosConcluidos: number, abertos: Array<{ precoServico: number; percentualComissao: number }>)` em `GanhosProfissional.ts`.
  - Quando `periodo === 'dia'` em `PrismaGanhosProfissional.ts`, consultar os agendamentos abertos da profissional entre `start` e `end` (`status: { in: ['agendado', 'confirmado', 'em_atendimento', 'em_andamento'] }`) com `servico.precoBase` e a regra de comissão, anexando `previstoRestanteHoje`, `previsaoAteFimDoDia` e `atendimentosTotaisDia` ao retorno.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/modules/financeiro/application/__tests__/mes-v3.test.ts src/modules/financeiro/application/__tests__/ganhos-profissional.test.ts --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/financeiro/application/queries/mes-v3.ts src/modules/financeiro/infrastructure/PrismaMesV3.ts src/modules/financeiro/application/use-cases/GanhosProfissional.ts src/modules/financeiro/infrastructure/PrismaGanhosProfissional.ts src/modules/financeiro/application/__tests__/mes-v3.test.ts src/modules/financeiro/application/__tests__/ganhos-profissional.test.ts
git commit -m "feat(financeiro-be): include sublocadas in Mes porProfissional and add daily forecast to GanhosProfissional"
```

---

### Task 8: Lapidação da Tela `Financeiro › Visão Geral` com `@/components/v3`

**Files:**
- Modify: `src/features/financeiro/visao-geral/api/visao-geral.ts`
- Modify: `src/features/financeiro/visao-geral/model/visao-geral.ts`
- Modify: `src/features/financeiro/visao-geral/components/cartoes.tsx`
- Modify: `src/features/financeiro/visao-geral/screens/aba-visao-geral.tsx`
- Modify: `src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx`

**Interfaces:**
- Consumes: `KpiTile`, `AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `CapsuleBarChart`, `ProfessionalPerfCard`, `OccupancyHeatmap`, `Tile`, `Segmented`, `ReadStateView` from `@/components/v3`.
- Produces: `AbaVisaoGeral` renderizando as 5 linhas completas aprovadas na spec (5 KPIs Direção 1 no topo; Faturamento Acumulado `1.65fr` + Para onde vai a receita `1fr`; Serviços com lucro do salão + Equipe com 2 anéis; Clientes 6 meses em cápsulas gêmeas + Origem + Perdas & Faltas; Mapa de Ocupação com janela ociosa + Despesas por categoria), com cada arquivo `< 360` linhas.

- [ ] **Step 1: Update `src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx` with tests for the new analytical blocks**

Read `src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx` and update/add assertions checking:
- Os 5 KPIs de topo (`Faturamento`, `Lucro líquido do salão`, `Agenda ocupada`, `Ticket médio`, `Clientes & Retorno`);
- O bloco `Para onde vai a receita` (`RevenueSplitArc`) quando `divisaoReceita` está presente;
- A pílula de ganho líquido do salão nos serviços (`R$ ... salão (...%)`);
- Os blocos de `De onde vieram as novas`, `Perdas · faltas e cancelamentos` e `Despesas` por categoria.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx --reporter=dot`
Expected: FAIL.

- [ ] **Step 3: Update `api/visao-geral.ts`, `model/visao-geral.ts`, `components/cartoes.tsx`, and `screens/aba-visao-geral.tsx`**

- Em `src/features/financeiro/visao-geral/api/visao-geral.ts`: adicionar os novos campos ao `visaoGeralSchema` com `.optional()` para que fixtures antigas continuem válidas e payloads novos sejam tipados de ponta a ponta.
- Em `src/features/financeiro/visao-geral/components/cartoes.tsx`: manter helpers leves e adicionar o subcomponente `BlocoClientesAnalitico` (contendo `CapsuleBarChart` 6 meses, `DualBarList` de origem e cartão `Perdas · faltas e cancelamentos` com fios `0.5px`) para que `aba-visao-geral.tsx` fique enxuto (< 320 linhas).
- Em `src/features/financeiro/visao-geral/screens/aba-visao-geral.tsx`: plugar `KpiTile`, `AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `ProfessionalPerfCard`, `BlocoClientesAnalitico` e `OccupancyHeatmap`.

- [ ] **Step 4: Run focal tests and architecture check**

Run: `npx vitest run src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx src/features/financeiro/visao-geral/__tests__/visao-geral-model.test.ts --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/financeiro/visao-geral/api/visao-geral.ts src/features/financeiro/visao-geral/model/visao-geral.ts src/features/financeiro/visao-geral/components/cartoes.tsx src/features/financeiro/visao-geral/screens/aba-visao-geral.tsx src/features/financeiro/visao-geral/__tests__/aba-visao-geral.test.tsx
git commit -m "feat(visao-geral): refactor Financeiro Visao Geral with v3 kit charts and full analytical KPIs"
```

---

### Task 9: Lapidação de `Financeiro › Mês` e `Financeiro › Dia`

**Files:**
- Modify: `src/features/financeiro/mes/api/mes.ts`
- Modify: `src/features/financeiro/mes/screens/aba-mes.tsx`
- Modify: `src/features/financeiro/dia/screens/financeiro-dia.tsx`
- Modify: `src/features/financeiro/__tests__/repasses-despesas-mes.test.tsx`
- Modify: `src/features/financeiro/dia/__tests__/financeiro-dia.test.tsx`

**Interfaces:**
- Consumes: `KpiTile`, `CapsuleBarChart`, `PillTag`, `Money`, `Tile`, `formatBRL` from `@/components/v3`.
- Produces:
  - `AbaMes` usando `KpiTile` nos 4 cartões do topo (com `margemPct` ou `faltaParaCobrirDespesas` no card de `Lucro do salão`), `CapsuleBarChart` (`mode="single"`) no `Faturamento por dia`, DRE com fios `0.5px` (`border-hair`) e `TabelaPorProfissional` com a nova coluna `Ficou com o salão` e badge `Sublocada · aluguel` para profissionais `sublocada`.
  - `FinanceiroDiaAba` / `DiaConteudo` usando `KpiTile` nos 4 cartões do topo, com barra de progresso `Recebido hoje + R$ X em N comandas abertas = Previsto do dia` quando houver comandas abertas, e subtítulo da fórmula da gaveta (`Troco R$ X + Dinheiro R$ Y − Saídas R$ Z`) no card `Dinheiro esperado na gaveta`.

- [ ] **Step 1: Add failing tests in `src/features/financeiro/__tests__/repasses-despesas-mes.test.tsx` and `src/features/financeiro/dia/__tests__/financeiro-dia.test.tsx`**

Read both test files and add assertions for:
- Em `repasses-despesas-mes.test.tsx`: coluna `Ficou com o salão` na tabela por profissional e exibição de profissional sublocada quando presente.
- Em `financeiro-dia.test.tsx`: resumo de previsão do dia (`Previsto do dia`) quando há `comandasAbertas` e subtítulo da fórmula do caixa (`Troco`) no card da gaveta.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/features/financeiro/__tests__/repasses-despesas-mes.test.tsx src/features/financeiro/dia/__tests__/financeiro-dia.test.tsx --reporter=dot`
Expected: FAIL.

- [ ] **Step 3: Update `mes/api/mes.ts`, `mes/screens/aba-mes.tsx`, and `dia/screens/financeiro-dia.tsx`**

- Em `src/features/financeiro/mes/api/mes.ts`: adicionar `tipoVinculo: z.enum(['comissionada', 'sublocada']).optional()` e `ficouComSalao: z.number().optional()` em `profissionalMesSchema`, e `margemPct: z.number().optional()`, `faltaParaCobrirDespesas: z.number().optional()` em `mesSchema`.
- Em `src/features/financeiro/mes/screens/aba-mes.tsx`: usar `KpiTile`, `CapsuleBarChart` e adicionar a coluna `Ficou com o salão` (com `p.ficouComSalao ?? (p.faturou - p.parteDela)`) + `PillTag` `Sublocada` quando `p.tipoVinculo === 'sublocada'`.
- Em `src/features/financeiro/dia/screens/financeiro-dia.tsx`: usar `KpiTile` nos 4 cartões do topo; calcular `previstoAbertas = dia.comandasAbertas.reduce((s, c) => s + centavos(c.valorPrevisto), 0) / 100` e `totalPrevistoDia = recebido.valor + previstoAbertas`; passar `visual={{ kind: 'progress', ... }}` quando `previstoAbertas > 0` e exibir a fórmula da gaveta no subtítulo do card `Dinheiro esperado na gaveta`.

- [ ] **Step 4: Run focal tests**

Run: `npx vitest run src/features/financeiro/__tests__/repasses-despesas-mes.test.tsx src/features/financeiro/dia/__tests__/financeiro-dia.test.tsx --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/financeiro/mes/api/mes.ts src/features/financeiro/mes/screens/aba-mes.tsx src/features/financeiro/dia/screens/financeiro-dia.tsx src/features/financeiro/__tests__/repasses-despesas-mes.test.tsx src/features/financeiro/dia/__tests__/financeiro-dia.test.tsx
git commit -m "feat(financeiro-ui): upgrade AbaMes and FinanceiroDia with KpiTile, CapsuleBarChart, sublocadas and cash drawer formula"
```

---

### Task 10: Lapidação do `Portal da Profissional` (`Início` e `Ganhos`) e `Clientes`

**Files:**
- Modify: `src/features/profissional/api/ganhos-contract.ts`
- Modify: `src/features/profissional/screens/inicio-profissional.tsx`
- Modify: `src/features/profissional/screens/ganhos-profissional.tsx`
- Modify: `src/features/clientes/model/clientes-model.ts`
- Modify: `src/features/clientes/screens/clientes-computador.tsx`
- Modify: `src/features/profissional/__tests__/profissional-ganhos.test.tsx`
- Modify: `src/features/clientes/__tests__/clientes-model.test.ts`

**Interfaces:**
- Consumes: `EarningsHeroTile`, `CapsuleBarChart`, `StatusBanner`, `formatBRL` from `@/components/v3`.
- Produces:
  - `ProHero` em `inicio-profissional.tsx` usando `EarningsHeroTile` com a pílula `"Até o fim do dia ≈ R$ X"` quando `ganhos.previsaoAteFimDoDia` > `ganhos.total`.
  - `GanhoNoPeriodo` em `ganhos-profissional.tsx` exibindo a separação explícita `Comissões R$ X · Gorjetas R$ Y (100% sua)` abaixo do total do período e `CapsuleBarChart` para as barras.
  - `calcularPotencialRetorno(itens: ClienteLinha[]): number` em `src/features/clientes/model/clientes-model.ts` e exibição de `"Potencial estimado ≈ R$ X"` no cartão `Para chamar de volta hoje` em `clientes-computador.tsx`.

- [ ] **Step 1: Add failing tests in `src/features/profissional/__tests__/profissional-ganhos.test.tsx` and `src/features/clientes/__tests__/clientes-model.test.ts`**

- Em `clientes-model.test.ts`: testar `calcularPotencialRetorno` somando o ticket médio histórico (`totalGasto / visitas`) apenas das clientes com `ritmo === 'passou'`, ignorando clientes com `visitas === 0` ou sem `totalGasto`.
- Em `profissional-ganhos.test.tsx`: testar que a tela de Ganhos exibe a linha de decomposição `Comissões` e `Gorjetas (100% sua)`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/features/profissional/__tests__/profissional-ganhos.test.tsx src/features/clientes/__tests__/clientes-model.test.ts --reporter=dot`
Expected: FAIL.

- [ ] **Step 3: Implement updates in `ganhos-contract.ts`, `inicio-profissional.tsx`, `ganhos-profissional.tsx`, `clientes-model.ts`, and `clientes-computador.tsx`**

- Em `src/features/profissional/api/ganhos-contract.ts`: adicionar `previstoRestanteHoje: valor.optional()`, `previsaoAteFimDoDia: valor.optional()` e `atendimentosTotaisDia: z.number().int().nonnegative().optional()` ao `ganhosSchema`.
- Em `src/features/profissional/screens/inicio-profissional.tsx`: usar `EarningsHeroTile` em `ProHero`, incluindo a pílula `Até o fim do dia ≈ ${formatBRL(ganhos.previsaoAteFimDoDia)}` quando `ganhos?.previsaoAteFimDoDia && ganhos.previsaoAteFimDoDia > ganhos.total`.
- Em `src/features/profissional/screens/ganhos-profissional.tsx`: em `GanhoNoPeriodo`, exibir abaixo do cabeçalho o resumo separado `Comissões ${formatBRL(ganhos.comissoes)} · Gorjetas ${formatBRL(ganhos.gorjetas)} (100% sua)` separado por fio `0.5px` (`border-hair`).
- Em `src/features/clientes/model/clientes-model.ts`: exportar `calcularPotencialRetorno(itens: ClienteLinha[]): number`.
- Em `src/features/clientes/screens/clientes-computador.tsx`: usar `IconCircle` nos 3 cartões de topo e exibir a pílula `"Potencial ≈ R$ X"` no cartão `glass-accent` `"Para chamar de volta hoje"` quando `potencialRetorno > 0`.

- [ ] **Step 4: Run focal tests**

Run: `npx vitest run src/features/profissional/__tests__/profissional-ganhos.test.tsx src/features/clientes/__tests__/clientes-model.test.ts --reporter=dot && npm run test:arch`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/profissional/api/ganhos-contract.ts src/features/profissional/screens/inicio-profissional.tsx src/features/profissional/screens/ganhos-profissional.tsx src/features/clientes/model/clientes-model.ts src/features/clientes/screens/clientes-computador.tsx src/features/profissional/__tests__/profissional-ganhos.test.tsx src/features/clientes/__tests__/clientes-model.test.ts
git commit -m "feat(profissional,clientes): add daily earnings forecast, commission vs tips split and return potential in R$"
```

---

### Task 11: Upgrade de Segurança Next.js `16.4.6`, Limpeza e Portões Finais (`DEC-031`)

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `src/__tests__/ui/design-system-baseline.json`
- Modify: `docs/execution/STATE.md`
- Modify: `docs/execution/HANDOFF.md`

**Interfaces:**
- Consumes: Todas as tarefas anteriores (Tasks 1–10) e o commit `793e3f3` (`chore/next-16.4.6`).
- Produces: Aplicativo em Next.js `16.4.6`, baseline da catraca `test:ui` atualizado sem regressões, `.superpowers/brainstorm/` limpo e todas as suítes de verificação verdes.

- [ ] **Step 1: Apply Next.js `16.4.6` upgrade and clean up temporary brainstorm directory**

Run:
```bash
git cherry-pick --no-commit 793e3f3
rm -rf .superpowers/brainstorm
```
Expected: `package.json` and `package-lock.json` updated to `next@16.4.6` and `eslint-config-next@16.4.6`.

- [ ] **Step 2: Update `test:ui` ratchet baseline and verify `UI-001..008`**

Run: `node scripts/ui-ratchet.mjs --write && npm run test:ui`
Expected: PASS (`UI-001..008` with 0 regressions; `UI-004`, `UI-005`, `UI-008` all 0).

- [ ] **Step 3: Run typecheck, lint, architecture tests, and full unit test suite**

Run: `npm run test:arch && npx tsc --noEmit && npm run lint && npx vitest run`
Expected: All suites PASS with 0 errors.

- [ ] **Step 4: Update `docs/execution/STATE.md` and `docs/execution/HANDOFF.md` and commit**

Registrar o Handoff #079 em `docs/execution/HANDOFF.md` e atualizar `docs/execution/STATE.md` com a conclusão do Design System v3 Completo (`/dev/kit`), enriquecimento real dos Dashboards e upgrade Next.js `16.4.6`.

```bash
git add package.json package-lock.json src/__tests__/ui/design-system-baseline.json docs/superpowers/specs/2026-11-18-design-system-v3-kit-e-dashboards-design.md docs/superpowers/plans/2026-11-18-design-system-v3-kit-e-dashboards.md docs/execution/STATE.md docs/execution/HANDOFF.md
git commit -m "chore(release): upgrade next to 16.4.6, update UI ratchet baseline and record handoff #079"
```
