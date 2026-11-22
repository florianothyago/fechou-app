---
title: Design System v3 Completo, Vitrine /dev/kit e Dashboards Analíticos
date: 2026-11-18
status: draft
project: Fechou
author: Thyago & Antigravity
---

# Especificação de Design — Design System v3 Completo (`/dev/kit`), Enriquecimento de KPIs e Lapidação de Telas

## 1. Intenção e Por Quê (Intent & Why)

Durante a revisão visual do **Fechou** em 2026-11-18, identificamos duas causas estruturais para a diferença de acabamento entre os protótipos do lab (`kit-01.jpg`, `desk-01..49`, `gm-01..07`, `pro-01..11`) e o aplicativo real:

1. **Design System incompleto na camada de blocos compostos (`src/components/v3/` e `/dev/kit`):** A vitrine `/dev/kit` implementava apenas 8 grupos atômicos (Cores, Tipografia, `Money`, `Tile` vazio, `Segmented`/`Pill`/`PillTag`, `ReadStateView`, `Sheet3`/`SidePanel`/`CommandSearch` e `toastUndo`). Os 7 blocos compostos do `kit-01.jpg` e todos os componentes de visualização de dados (KPIs, gráficos, rankings, mapa de calor) ficaram de fora do kit e foram programados de forma avulsa dentro das pastas de `src/features/`.
2. **Perda de riqueza analítica nos Dashboards após o enxugamento de mocks (`UI-FUND-03`):** Para eliminar números fictícios, a tela `Financeiro › Visão Geral` perdeu elementos essenciais que já existem nas tabelas do banco PostgreSQL (`Cliente.origem`, `Agendamento.status` para faltas/cancelamentos, `Despesa.categoria`, ganho líquido do salão por serviço, série de 6 meses de clientes e série semanal para sparklines/cápsulas). Além disso, `Financeiro › Mês`, `Financeiro › Dia`, `Ganhos da Profissional` e `Clientes` carecem de indicadores complementares que o banco já pode fornecer.

**Regra de ouro estabelecida (registrada no Brain em `wiki/concepts/Design System completo antes das telas e esteira agentica de vitrine.md`):**
> Todo componente composto do lab ou de dashboard nasce primeiro em `src/components/v3/`, é exposto e validado visualmente com todos os estados em `http://localhost:3000/dev/kit`, e só depois é consumido pelas telas em `src/features/`, mantendo zero duplicação de estilo e 100% de conformidade com a catraca `npm run test:ui` (`DEC-031`) e `npm run test:arch` (`DEC-024`/`DEC-025`).

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (Goals)
- **G1 (Fase 1 — Kit Visual Completo em `src/components/v3/` e `/dev/kit`):** Criar e expor na vitrine `/dev/kit` todos os blocos compostos faltantes do `kit-01.jpg` e a nova família de componentes de Dashboard e Gráficos (Fintech Clean Editorial, baseada nas referências originais `ref-03`, `ref-05`, `ref-06`, `ref-07`, `ref-08`, `ref-09` e `ref-10`).
- **G2 (Fase 2 — Enriquecimento Real do Backend):** Atualizar as consultas em `src/modules/financeiro/` e `src/modules/clientes/` para devolver dados reais processados do PostgreSQL (sem nenhum dado mockado/inventado) que alimentam os novos gráficos e os 4 complementos aprovados.
- **G3 (Fase 3 — Lapidação das Telas + Upgrade Next.js 16.4.6):** Refatorar `Financeiro › Visão Geral`, `Financeiro › Mês`, `Financeiro › Dia`, `Início` (Desktop e Mobile), `Agenda`, `Portal da Profissional` (`Início` e `Ganhos`) e `Clientes` para usar os componentes de `src/components/v3/`, atualizar o baseline de `test:ui` / `test:visual` e integrar o upgrade de segurança do Next.js `16.4.6`.

### Não-Objetivos (Non-Goals)
- **NG1:** Não alterar regras de negócio financeiras já auditadas do motor de comissão (`ComissionEngine`) nem o isolamento transacional `Serializable` (`ARCH-005`).
- **NG2:** Não implementar integrações externas bloqueadas no backlog do piloto (`STORAGE` Supabase real, `WA-PILOT` 360dialog/n8n, `GESTORA-RECOVERY`), nem a tela de `Mensagens` (que aguarda spec de produto própria conforme Handoff #078).
- **NG3:** Não reintroduzir bibliotecas pesadas que foram removidas na limpeza `UI-FUND-02` / Handoff #076 (`recharts`, `react-day-picker`, `embla-carousel-react`), mantendo os componentes gráficos em SVG/CSS puro, leve, acessível e 100% aderente aos tokens de `globals.css`.

### Anti-Objetivos (Anti-Goals — O que tornaria a entrega uma falha mesmo funcionando)
- **AG1 ("Cara genérica de IA"):** Proibido usar emojis em cabeçalhos de KPIs, quadrados coloridos chapados para ícones, números de destaque em negrito pesado (`font-weight: 600/700`), pílulas pretas (`#1A1C23`) sobre gráficos claros ou "caixas cinzas dentro de caixas".
- **AG2 (Poluição visual nos gráficos):** Proibido repetir o círculo `.icirc` nos cabeçalhos dos gráficos grandes inferiores (o `.icirc` é exclusivo dos cards KPI de topo e cartões Bento); proibido colocar linha vermelha de "fixas cobertas" cortando o gráfico de faturamento acumulado; proibido deixar card escuro de tooltip fixo em cima do gráfico (o tooltip detalhado só aparece sob interação hover/foco).
- **AG3 (Violação das catracas `test:arch` ou `test:ui`):** Proibido adicionar cores hexadecimais literais, tamanhos de fonte arbitrados fora da escala de `globals.css`, arquivos acima de 400 linhas (`UI-004`) ou componentes em `components/` que importem hooks de dados (`UI-008`).

---

## 3. Restrições Arquiteturais e Regras Visuais (`DEC-024`, `DEC-028`, `DEC-031`)

1. **Assinatura Visual Aprovada (Fintech Clean Editorial):**
   - **Ícones de KPI (`.icirc`):** Círculo fino de `36px–40px` com borda `1px solid rgba(26,28,35,0.13)`, fundo translúcido e ícone SVG `lucide-react` com `strokeWidth={1.8}`.
   - **Tipografia de Valores:** Sempre via componente `<Money>` ou peso leve (`font-weight: 300`, `letter-spacing: -0.04em`, `tabular-nums`) com `R$` (`0.42em`) e centavos (`0.48em`) menores.
   - **Material dos Cartões:** Liquid Glass v3.1 (`glass` em `globals.css`) sobre o fundo vivo (`.amb`), e no máximo **um destaque colorido (`glass-accent` / `.gl`) por tela**.
   - **Divisores Internos:** Exclusivamente fios de `0.5px` (`--hair`), sem sub-caixas cinzas dentro de cartões.
2. **Fronteiras de Código (`ARCH-001..007` e `UI-001..008`):**
   - Componentes em `src/components/v3/` são 100% puros de apresentação (recebem dados e callbacks via `props`; nunca importam hooks de API/query nem módulos de `src/features/`).
   - Nenhum arquivo pode ultrapassar 400 linhas (`UI-004`).

---

## 4. Abordagens Consideradas e Escolha

| Abordagem | Descrição | Trade-offs | Decisão |
|---|---|---|---|
| **1. Kit Completo do Lab + Dashboards Fintech Clean Editorial + Backend Real (Escolhida)** | Completar `src/components/v3/` e `/dev/kit` com os blocos compostos do `kit-01.jpg` e os novos componentes de Dashboard baseados nas `ref-03..10`; enriquecer as queries de backend com os dados reais existentes no banco; refatorar as telas. | Exige 3 fases coordenadas (Kit → Backend → Telas), mas garante consistência total, zero dado falso e reutilização em `Visão Geral`, `Mês`, `Dia`, `Início`, `Profissional` e `Clientes`. | **Escolhida por Thyago** |
| **2. Apenas Ajuste Visual Local nas Telas com Backend Atual** | Melhorar o CSS direto dentro de `src/features/financeiro/` sem mexer nos contratos de backend nem expandir `/dev/kit`. | Mais rápido no curto prazo, mas deixaria a Visão Geral sem origem de clientes, sem perdas/faltas, sem lucro líquido por serviço e manteria componentes fora da vitrine `/dev/kit`. | Descartada |
| **3. Adoção de Biblioteca Externa de Gráficos (Recharts / Tremor bruto)** | Reinstalar Recharts/Tremor e usar seus componentes padrão. | Reintroduz dependências removidas no Handoff #076, pesa no bundle e traz estética padrão difícil de casar com o Liquid Glass e as cápsulas em trilho da `ref-09/10`. | Descartada |

---

## 5. Especificação Detalhada das 3 Fases

### Fase 1 — Completar `src/components/v3/` e a Vitrine Viva `/dev/kit`

Todos os componentes abaixo serão criados em `src/components/v3/` (organizados em arquivos pequenos, $< 200$ linhas cada, reexportados por `src/components/v3/index.ts`), com testes unitários/acessibilidade e demonstrados em `src/app/dev/kit/kit-demo.tsx`:

#### 1.1. Blocos Compostos do `kit-01.jpg`
1. **`KpiTile` (`src/components/v3/kpi-tile.tsx`):**
   - Cabeçalho com círculo fino `.icirc` (ícone `strokeWidth={1.8}`) à esquerda e badge de variação (`DeltaBadge`), seta `↗` ou anel `.donering` à direita.
   - Corpo com valor grande em peso 300 (`Money` ou número formatado), rótulo (`13px/500`) e meta/subtítulo (`11.5px`).
   - Suporte a 4 adornos visuais opcionais (Direção 1 aprovada):
     - `sparkline`: curva suave Catmull-Rom → Bézier de borda a borda na base com degradê roxo suave;
     - `capsules`: minigráfico de 4 cápsulas verticais em trilho translúcido à direita do valor (`ref-09/10`);
     - `ring`: anel circular minimalista à direita do valor (`ref-09`) ou barra segmentada `.miniseg` (`4 de 10 fechados`);
     - `progress`: barra de progresso horizontal com preenchimento realizado + faixa listrada de previsão (`////`).
   - Variantes: `default` (vidro claro) e `accent` (`glass-accent` roxo→coral).
2. **`EarningsHeroTile` (`src/components/v3/earnings-hero-tile.tsx`):**
   - Cartão `glass-accent` da profissional (`pro-01` e `pro-09` / `ref-06`): título, seta `↗` ou selo de dado desatualizado, valor em `42px–46px` peso 300, barra segmentada de atendimentos concluídos (`prog`) e grupo de pílulas translúcidas (`gpills`: `"2 de 6 atendimentos"`, `"Até 18h ≈ R$ 220"`, `"Hoje às 17:00"`, `"❖ Pix"`).
   - Suporte ao modo **Folha sobre o Destaque (`SheetOverHero`, `ref-06`)** para a tela `Ganhos`.
3. **`ActionButton` & `InlineConfirm` (`src/components/v3/action-button.tsx`):**
   - Botão pílula de `48px` (`.pbtn`) nas variantes `coral` (ação única principal da tela), `purple`, `soft`, `line`, `dark` e tamanho `sm` (`36px`), além do botão circular `.cbtn.wa` (WhatsApp).
4. **`NextClientCard` (`src/components/v3/next-client-card.tsx`):**
   - Bloco "Próxima cliente" nos **3 momentos do `kit-01.jpg`**:
     - `normal` ("A seguir · em 10 min", avatar, itens com fio `0.5px`, observação/cuidado/fórmula da última vez, botões WhatsApp + `Chegou · começar`);
     - `late` ("+ 15 min de atraso" em âmbar, botões WhatsApp + `Não veio` + `Chegou`);
     - `in_service` / `over` ("Em atendimento · agora" ou "+10 min", barra de tempo percorrido roxa ou âmbar, impacto no horário de almoço/próxima cliente e botão coral `Fechar comanda`).
5. **`SuggestionCard` (`src/components/v3/suggestion-card.tsx`):**
   - Cartão translúcido (`.sug`) nas variantes `lavender` ("Horário livre") e `coral` ("Cliente sumida") com selo superior, título forte, explicação (incluindo potencial em R$ quando disponível) e rodapé com botão circular `↗`.
6. **`GroupedRowList`, `StepTimeline` e `StatusBanner` (`src/components/v3/grouped-list.tsx`, `step-timeline.tsx`, `status-banner.tsx`):**
   - `GroupedRowList`: cartão único (`.grp`) com linhas separadas por fio `0.5px` que começa após o ícone circular colorido (`.bi`), ação na linha e estado vazio positivo (`"Tudo em dia"`).
   - `StepTimeline`: linha do tempo pós-fechamento (`done`, `current` com halo coral, `pending` e `unsure` com borda tracejada âmbar).
   - `StatusBanner`: aviso neutro em vidro (`.ban`) onde a cor fica só no círculo do ícone (`warn` âmbar com botão `Verificar` ou `ok` verde).

#### 1.2. Componentes de Dashboard & Gráficos (`src/components/v3/charts/`)
7. **`AreaTrajectoryChart` (`src/components/v3/charts/area-trajectory-chart.tsx`):**
   - Fundo com matriz pontilhada sutil (`dot-bg`), curva suavizada do período atual com preenchimento em degradê vertical (`#7A62C7`), curva cinza contínua fina do período anterior (`#C8C5D0`), linha tracejada de previsão até o fim do mês, e ponto de hoje com halo + **pílula lavanda clara (`#F3F0FC`, borda `#D5CBF2`, texto `#6B52BB` — sem pílula preta e sem linha de custos fixos)**.
   - Tooltip interativo ao passar o mouse ou focar por teclado em cada dia (mostrando data, acumulado, mês anterior no mesmo dia e diferença em R$/%).
8. **`RevenueSplitArc` (`src/components/v3/charts/revenue-split-arc.tsx`):**
   - Medidor em meia-lua (`180°`) com pontas arredondadas mostrando a divisão da receita (Equipe e comissões em `#D5CBF2`, Despesas em `#F49D9B`, Lucro líquido do salão em `#7A62C7`), valor líquido central em peso 300 e **3 linhas abaixo separadas por fio de `0.5px` (`--hair`)** com valor em R$ e `%`.
9. **`DualBarList` (`src/components/v3/charts/dual-bar-list.tsx`):**
   - Lista de ranking para **Serviços**, **Origem de Clientes** e **Despesas por Categoria**:
     - Modo duplo (Serviços): trilho com barra lilás clara representando o faturamento bruto e barra interna roxa escura representando o ganho líquido do salão; no topo direito de cada linha, exibe a **pílula lavanda com o valor em R$ e % que o salão ganhou (`R$ 2.960 salão (30%)`)** ao lado do valor bruto (`R$ 9.860`).
     - Modo simples (Origem e Despesas): barra proporcional com valor e `%` à direita.
     - Rodapé separado por fio de `0.5px` (`--hair`).
10. **`CapsuleBarChart` (`src/components/v3/charts/capsule-bar-chart.tsx`):**
    - Cápsulas verticais arredondadas dentro de trilhos translúcidos (`ref-05`, `ref-09`, `ref-10`):
      - Modo **Gêmeas (`paired`)**: para `Clientes atendidas ( últimos 6 meses )` — cápsula roxa (Recorrentes) ao lado da cápsula coral (Novas), com o mês atual aceso.
      - Modo **Série Única (`single`)**: para `Faturamento por dia` em `Financeiro › Mês` (30 dias) e `Ganhos da semana` em `Profissional` (7 dias), destacando o dia atual.
11. **`ProfessionalPerfCard` (`src/components/v3/charts/professional-perf-card.tsx`):**
    - Cartão de performance da profissional na Visão Geral: avatar com iniciais em tom pastel, nome completo sem truncar, especialidade, badge de variação (`DeltaBadge`), `Faturou` e `Ticket`, e **2 anéis circulares** abaixo de um fio de `0.5px`: `% ocupada` e `% voltam`.
12. **`OccupancyHeatmap` (`src/components/v3/charts/occupancy-heatmap.tsx`):**
    - Grade dia × hora com escala relativa de 7 tons de roxo (`--chart-seq-1..7`), células fechadas neutras, contorno coral (`1.5px solid var(--coral-d)`) destacando a maior janela ociosa da semana, legenda compacta `menos ocupado ··· mais ocupado` e rodapé com fio `0.5px` + ação `Criar campanha →`.

---

### Fase 2 — Enriquecimento de Dados Reais no Backend (`src/modules/financeiro/` e `src/modules/clientes/`)

Sem alterar nenhuma regra contábil existente, enriqueceremos os retornos de leitura com dados já presentes no PostgreSQL:

1. **`GET /api/financeiro/visao-geral` (`PrismaVisaoGeral.ts`):**
   - **`indicadores.series`**: array de 4 pontos semanais dentro do período para alimentar as cápsulas (`resultado`, `retorno`) e a sparkline (`ticketMedio`), mais `horasLivresRestantes` na agenda e `retornoPct` (% de clientes atendidas no período que são recorrentes).
   - **`acumuladoAnterior`**: série acumulada diária do período anterior (`w.anteriorDe..w.anteriorAte`, já carregada em `daily`!) para desenhar a curva cinza comparativa no `AreaTrajectoryChart`.
   - **`divisaoReceita`**: `{ faturamentoBruto, comissoesEquipe, aluguelSublocadas, despesasFixas, despesasVariaveis, resultadoSalao, margemPct }` para alimentar o `RevenueSplitArc`.
   - **`servicos[]`**: acrescentar `liquidoSalao` (em R$, calculado subtraindo do faturamento do serviço as comissões de `ledger` daqueles agendamentos) e `margemSalaoPct`.
   - **`adicionaisResumo`**: `{ percentualAtendimentos, faturamentoTotal, variacaoPct }` calculado sobre os agendamentos finalizados do período que possuem `AgendamentoAdicional`.
   - **`profissionais[]`**: acrescentar `especialidade` (coluna `Profissional.especialidade`), `ticketMedio`, `retornoPct` (% das clientes atendidas por ela que têm $\ge 2$ visitas finalizadas) e `variacaoPct` (vs. período anterior).
   - **`clientes`**:
     - `serieMensal`: últimos 6 meses civis (`[{ mes, recorrentes, novas }]`) calculados sobre agendamentos finalizados;
     - `porOrigem`: agrupamento das clientes novas do período pela coluna `Cliente.origem` (`[{ origem, quantidade, pct }]`, normalizando `null` como `"Balcão / Não informado"`);
     - `perdas`: `{ faltasQtd, faltasValor, canceladosUltimaHoraQtd, canceladosUltimaHoraValor, clientesReincidentesQtd, faltasReincidentesQtd }` calculado sobre agendamentos do período com `status === 'no_show'` ou `status === 'cancelado'` (usando `Servico.precoBase` + adicionais).
   - **`despesasPorCategoria`**: agrupamento da tabela `Despesa` (na competência do período) pela coluna `Despesa.categoria` (`[{ categoria, tipo, valor, pct }]`), ordenado por maior valor.
   - **`janelaOciosa`**: `{ rotulo, ocupacaoPct, potencialReais }` calculado sobre `ocupacaoPorHora` identificando o bloco contíguo de horários com menor taxa de ocupação.

2. **`GET /api/financeiro/mes` (`PrismaMesV3.ts` e `mes-v3.ts` — Complemento 1 aprovado):**
   - Incluir profissionais **sublocadas** (`tipoVinculo === 'sublocada'`) na lista `porProfissional` (com `tipoVinculo`, `atendimentos`, `faturou`, `ticketMedio`, `parteDela` e nova propriedade **`ficouComSalao`** = `faturou - parteDela` para comissionadas ou `aluguelMensal` para sublocadas), sem somar o faturamento bruto da sublocada no faturamento bruto próprio do salão quando `geraFinanceiro === false`.
   - Acrescentar `margemPct` e `faltaParaCobrirDespesas` (quando `resultado < 0` com mês em aberto) para exibição contextual no card `Lucro do salão`.

3. **`GET /api/financeiro/dia` (`PrismaCaixaV3.ts` e `CaixaV3.ts` — Complemento 2 aprovado):**
   - O payload já traz `comandasAbertas` (com `valorPrevisto`), `trocoInicial`, `entradas` e `despesasGaveta`. Expor no modelo da aba Dia o `totalPrevistoDia` (`recebido + soma(comandasAbertas.valorPrevisto)`) para a barra de progresso do card Hero `Recebido hoje`, e o resumo da fórmula da gaveta (`Troco + Dinheiro − Saídas da gaveta`) no card `Dinheiro esperado na gaveta`.

4. **`GET /api/profissional/ganhos` (`PrismaGanhosProfissional.ts` — Complemento 3 aprovado):**
   - Quando `periodo === 'dia'` (ou no resumo de hoje), consultar também os agendamentos abertos da profissional na data civil (`status in ['agendado', 'confirmado', 'em_atendimento', 'em_andamento']`) e calcular `previstoRestanteHoje` aplicando o percentual de execução da régua do serviço, devolvendo `previsaoAteFimDoDia` (`total + previstoRestanteHoje`) e `atendimentosTotaisDia` (`atendimentosConcluidos + abertos`) para alimentar `"2 de 6 atendimentos"` e `"Até 18h ≈ R$ 220"` com dados 100% reais.
   - Exibir na tela `Ganhos` (`pro-09`) a separação explícita `comissoes` (serviços) vs. `gorjetas` (`100% sua`).

5. **`GET /api/clientes` / Resumo de Retenção (`Clientes` — Complemento 4 aprovado):**
   - No card de destaque `"Para chamar de volta hoje"` no topo de `Clientes`, calcular e exibir o **potencial estimado de retorno em R$** (soma do ticket médio histórico das clientes atrasadas no ciclo de retorno) usando o componente padronizado do kit `v3`.

---

### Fase 3 — Lapidação das Telas, Testes Visuais e Upgrade Next.js `16.4.6`

1. **Refatoração das Telas com `src/components/v3/`:**
   - `src/features/financeiro/visao-geral/`: substituir `cartoes.tsx`, `graficos.tsx` e `mapa-ocupacao.tsx` pelos componentes oficiais de `@/components/v3` e renderizar as 5 linhas completas aprovadas.
   - `src/features/financeiro/mes/`: aplicar os 4 `KpiTile` no topo, o `CapsuleBarChart` no faturamento diário, o DRE com fios de `0.5px` e a tabela por profissional com sublocadas e coluna `Ficou com o salão`.
   - `src/features/financeiro/dia/`: aplicar os 4 `KpiTile` com barra de previsto no `Recebido hoje` e fórmula explicativa na gaveta.
   - `src/features/inicio/` e `src/features/profissional/`: plugar `KpiTile`, `EarningsHeroTile`, `NextClientCard`, `SuggestionCard`, `GroupedRowList` e `CapsuleBarChart` na folha de Ganhos (`pro-09`).
   - `src/features/clientes/`: uniformizar o cartão roxo de topo (`docs/product/BACKLOG-TELAS.md`) com o kit `v3` e potencial em R$.
2. **Upgrade do Next.js (`16.4.3` → `16.4.6`):**
   - Integrar a atualização de segurança `next` e `eslint-config-next` para `16.4.6` (já pré-testada na branch `chore/next-16.4.6`).
3. **Portões de Qualidade e Catraca (`DEC-031`):**
   - Atualizar baseline de `npm run test:ui` (`node scripts/ui-ratchet.mjs --write`) e snapshots de `npm run test:visual` (`/dev/kit` em 320, 390 e 1180px).
   - Executar bateria final no fechamento: `npm run test:arch`, `npm run test:ui`, `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, integração PostgreSQL `55435` e E2E Playwright.
