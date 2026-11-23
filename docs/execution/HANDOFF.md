---
title: Última passagem de bastão
updated: 2026-11-23
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Última passagem de bastão

> **Objetivo:** registrar a entrega técnica da fase 1 do WhatsApp pela Evolution API e os critérios pendentes de ativação.

## WA-PILOT fase 1 — Evolution API (2026-11-22)

- **Branch:** `florianothyago/wa-pilot-fase-1`. Integração externa, nível 3. Revisão independente antes da integração da branch.
- **Entrega:** [INT-01](../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md) com os casos do chatbot e checagem determinística para a VPS. `criarAdaptadorEvolution` expõe o adaptador de texto pela porta existente e requer seleção explícita.
- **Decisão de 2026-11-23:** Thyago definiu envio automatizado direto Fechou → Evolution e n8n apenas nos fluxos de conversa. O adaptador devolve `key.id` como `providerMessageId`. A finalização do envio grava em `MensagemDisparo.provedorMensagemId` na mesma operação que consolida a tentativa. A transição foi verificada com Prisma simulado.
- **Prova local:** Evolution 2.3.7 em `127.0.0.1:8085`, HTTP 401 para chave inválida, 200 para a lista vazia autenticada e 404 para sessão e rota de envio de instância ausente. O POST diagnóstico usou corpo vazio, sem destinatário. Envio externo desativado.
- **Verificações de 2026-11-23:** arquitetura 21/21, interface 55/55, Vitest 1205 passaram e 142 foram pulados, além de TypeScript e `check:plan`. O comando `db:e2e:down` encontrou a vaga 2 sem credenciais locais. Docker confirmou ausência de contêiner e volume da vaga.
- **Próxima ação:** manter `wa.me` no piloto. Na fase 2, ligar o adaptador à fila, receber `messages.update` no Fechou e correlacionar os eventos por salão e recibo. Validar a trava vigente do planejador e os fluxos de conversa no n8n. Pareamento, mensagens reais com o número de teste e condições de implantação dependem de autorização e prova.
- O handoff do banco de teste por worker está preservado em `108a31f`. Guia de vagas em [Docker local](../reference/DOCKER-LOCAL.md#vagas-para-testes-paralelos).

## Handoff #082 — Docker local na `main` (2026-11-22)

- **Branch:** `florianothyago/docker-local`, coordenada pelo bot CTO no Orca. Fora da fila (preparação local liberada pelo OPS-03 ENV-A).
- **Feito:** `Dockerfile` multi-stage (Node 22.16, Prisma gerado no build, etapa `migrate` separada, usuário `node`), `.dockerignore`, `compose.local.yaml` (projeto `fechou-local`: `postgres` 55436, `migrate`, `app` 3200, `evolution` v2.3.7 8085 com `evolution-db` próprio, `n8n` 5679, tudo em `127.0.0.1`), `.env.docker.example` (valores fictícios; `.env.docker` ignorado), scripts `docker:up|down|logs`, guia `docs/reference/DOCKER-LOCAL.md` (`4fb152c`). Sem WhatsApp conectado, sem Supabase real.
- **Provas:** sobe do zero, `migrate` sai 0, 37 migrations persistem após `down`/`up`; `/login`, Evolution e n8n HTTP 200; CSS e `public` servidos pelo container; login responde 401 consultando o banco. Imagem do app ~558 MB.
- **Gates:** `check:plan`, `test:arch` 21, `tsc`, `lint`, `test:ui` 55, `vitest` 1165 PASS / 142 SKIP, `build`.
- **Aberto:** `npm ci` aponta 17 vulnerabilidades (10 moderadas, 7 altas), preexistentes; persistência de dados do n8n e da Evolution não provada (sem dados).
- **Calibração (TIME-DE-AGENTES):** nível 2, Codex `gpt-6.1-terra` high, passou de primeira (1 correção interna de `DIRECT_URL`), sem revisão separada.
- **Next Action Prompt:** banco de teste por worker (paralelismo); `WA-PILOT` com Evolution API; `GESTORA-RECOVERY`.

## Handoff #081 — fotos no Supabase Storage na `main` (2026-11-22)

- **Branch:** `florianothyago/storage-fotos` (sobre a branch wip `STORAGE`), coordenada pelo bot CTO no Orca.
- **Feito:** adaptador `SupabaseStorageFotos` no catálogo (`49e1f9c`): bucket público `servicos`; foto removida vai para o bucket privado `servicos-lixeira` no mesmo caminho e o desfazer em até 30 dias a traz de volta; checagem de gestora, serviço do salão e limite de 3 fotos antes de gravar; `Cache-Control: no-store` no envio (link público para em até 60 s); marcador intermediário com `ordem` negativa nas removidas (sem migration); expurgo por `scripts/expurgar-fotos-removidas.ts`; fallback em memória sem config. DEC-029, `docs/modules/catalogo.md` e OPS-03 atualizados (`af4193c`). Revisão pediu reconciliar movimentações interrompidas (`7c1761e`). Prova real no projeto Supabase de teste aprovada por Thyago.
- **Gates:** `check:plan`, `test:arch` 21, `tsc`, `lint`, `test:ui` 55, `vitest` 1165 PASS, `test:integration:e2e` 145 (PG 55435), `build`, `test:e2e` 23/23.
- **Implantação (OPS-03):** criar `servicos` (público) e `servicos-lixeira` (privado) no ambiente final; agendar o expurgo na VPS.
- **Calibração (TIME-DE-AGENTES):** nível 3 (integração externa), Codex `gpt-6.2-sol` high, várias rodadas (paradas de escopo e reinícios de Docker/Orca); revisão Claude `opus` alto, 2 ajustes; correção passou de primeira, sem segunda revisão.
- **Next Action Prompt:** `WA-PILOT` com Evolution API (reescrever INT-01 e o comentário em `src/modules/comunicacao/index.ts:52`); `GESTORA-RECOVERY`; refatorações adiadas de Início/Agenda; `LOAD-TEST` depois da VPS.

## Handoff #080 — kit v3 fechado e integrado na `main` (2026-11-22)

- **Branch:** `florianothyago/kit-v3-gates` (sobre `feat/design-system-v3-kit-dashboards`), coordenada pelo bot CTO no Orca.
- **Feito:** merge da `main` (docs: TIME-DE-AGENTES, OPS-05/`LOAD-TEST`, `BACKLOG-TELAS` em `docs/product/`, DEC-032 Evolution API); links do BACKLOG-TELAS corrigidos (`608eb4a`); Visão Geral passa no `AUD-VISAO-GERAL`: "Criar campanha →" vira "Ver clientes para chamar →" e contraste AA só nessa tela via prop opcional `contrast="aa"` em `DualBarList`, `ProfessionalPerfCard`, `CapsuleBarChart`, `OccupancyHeatmap` e `RevenueSplitArc` (padrão `lab` sem mudança) (`54e0f89`); baseline do `test:visual` regravada após aprovação de Thyago pela galeria de capturas (`91f506e`).
- **Gates:** `check:plan`, `test:arch` 21, `tsc`, `lint`, `test:ui` 55, `vitest` 1137 PASS / 142 SKIP, `test:integration:e2e` 145 (PG 55435), `build`, `test:e2e` 23/23, `test:visual` 3/3.
- **Armadilha:** `npm run test:integration` usa o banco de desenvolvimento 55434 (dados demo). Workers usam `db:e2e:up` + `test:integration:e2e` (55435).
- **Calibração (TIME-DE-AGENTES):** gates e links = nível 2, Codex `gpt-6.1-terra` high, parou corretamente na falha (2 rodadas por erro de briefing de banco); Visão Geral = classificada nível 3, Claude `opus` alto, passou de primeira (pela regra nova seria nível 2, `sonnet` médio); revisão Codex `gpt-6.1-terra` médio, sem achados; baseline = nível 1, Codex `gpt-6.1-terra` low, 2 rodadas (critério 4/4 errado no briefing, eram 3 testes).
- **Next Action Prompt:** `STORAGE` (branch `STORAGE`, wip `01cb9ff`, nível 3 por integração externa); `WA-PILOT` com Evolution API (revisar INT-01 e o comentário em `src/modules/comunicacao/index.ts:52`); refatorações adiadas de Início/Agenda.

## Handoff #079 — Design System v3 (Kit + Gráficos Editoriais + Dashboards Reais)

- **Branch:** `feat/design-system-v3-kit-dashboards` (base `main` em `254d367`).
- **Especificação e plano:** `docs/superpowers/specs/2026-11-18-design-system-v3-kit-e-dashboards-design.md` e `docs/superpowers/plans/2026-11-18-design-system-v3-kit-e-dashboards.md`.
- **Entregue nesta branch:**
  - **Fase 1 (Kit e Gráficos v3 — `d129d31`, `fd61898`, `a694504`, `40c1538`, `69d9302`):** adicionados `KpiTile`, `IconCircle`, `DeltaBadge`, `EarningsHeroTile`, `ActionButton`, `WhatsAppCircleButton`, `NextClientCard`, `SuggestionCard`, `GroupedRowList`, `StepTimeline`, `StatusBanner` e os 6 gráficos em `src/components/v3/charts/` (`AreaTrajectoryChart`, `RevenueSplitArc`, `DualBarList`, `CapsuleBarChart`, `ProfessionalPerfCard`, `OccupancyHeatmap`), além de vitrine interativa em `/dev/kit` (`src/app/dev/kit/`). Correção de imutabilidade no render em `src/components/v3/charts/revenue-split-arc.tsx` (`buildSplitSegments`) e precisão inteira opcional compartilhada (`Money`/`KpiTile`/`RevenueSplitArc`).
  - **Fase 2 (Consultas reais — `1f03eb7`, `f161324`):** enriquecimento de `PrismaVisaoGeral.ts`, `PrismaMesV3.ts` (inclusão de vínculo `sublocada` sem inflar receita bruta do salão) e `PrismaGanhosProfissional.ts` (`calcularPrevisaoHoje` com agendamentos abertos), sem alterar motores de comissão ou transações `Serializable`.
  - **Fase 3 (Telas refatoradas — `98f5e18`, `7a79f12`, `1e8f9fb`):** `Financeiro › Visão Geral`, `Mês`, `Dia`, `Portal da Profissional › Ganhos`, `ProHero` (`Início da Profissional`) e `Clientes` para consumir `@/components/v3`. Baseline da catraca `test:ui` (`src/__tests__/ui/design-system-baseline.json`) reduzida e travada em `UI-001: 87`, `UI-002: 102`, `UI-003: 98`, `UI-004: 15`, `UI-006: 0`, `UI-008: 0`, `0` ciclos.
  - **Correções pós-revisão de branch (TDD):**
    - `PrismaGanhosProfissional.ts`: previsão de atendimentos abertos corrigida para usar `percentualC` da régua (parcela executante, com filtro por `salonId` e ordenação determinística), excluir profissionais `sublocada` (`geraFinanceiro: true`), aplicar janela civil UTC de `agendamento.dataHora` (`T00:00:00Z`) e calcular `Adicional` com `modoComissao === 'fixo'` sem aplicar o percentual do serviço (`GanhosProfissional.ts`).
    - `visao-geral.ts` e `PrismaVisaoGeral.ts`: removido fallback fictício de `R$ 120` em `calcularJanelaOciosa` quando `ticketMedioReais <= 0` (`potencialReais: 0`), ancorada `serieMensalClientes` em `min(hoje, w.ate)` no modo `ano`, incluído alias `'nao-compareceu'` e clientes inativas nas perdas (excluindo `sublocada` das perdas e mantendo `sumidas` apenas em ativas).
    - `AreaTrajectoryChart`, `RevenueSplitArc` e `Visão Geral`: trajetória anterior limitada a `1..totalDays` para não estourar a largura em meses menores, precisão inteira e tratamento explícito de `aluguelSublocadas` / prejuízo líquido em `RevenueSplitArc`, e CTA da janela ociosa conectado a `/clientes` via `actionHref`.
    - `Mês` e `Início da Profissional`: aviso `"Falta R$ ... p/ cobrir despesas"` restrito ao mês em aberto (`mes === hoje.slice(0, 7)`) e contagem de atendimentos do `ProHero` alinhada com `atendimentosTotaisDia` (reduzindo `inicio-profissional.tsx` para 526 linhas).
- **Itens adiados para próxima onda (não incluídos nesta branch):** refatoração das telas independentes `src/features/inicio/` e `src/features/agenda/` e adoção de `NextClientCard` em `src/features/profissional/screens/inicio-profissional.tsx`; asserções automatizadas de acessibilidade com `vitest-axe` (pacote não instalado offline); revisão de contraste do token `text-ink-3`.
- **Next.js `16.4.6`:** `package.json` e `package-lock.json` na `main` já apontam para `next` / `eslint-config-next` `^16.4.6`; o `node_modules/next` local permaneceu em `16.4.3` no ambiente offline até a execução de `npm ci`.
- **Verificações executadas após o último ajuste de código:** `npm run test:arch` (21/21), `npm run test:ui` (55/55), `npm run lint` (0 erros), `npx tsc --noEmit` (0 erros) e `npx vitest run --project node --project jsdom --reporter=dot` (167 arquivos / 1140 testes aprovados).
- **Não executado nesta rodada:** `npm ci`, integração PostgreSQL (`npm run test:integration`), `npm run build`, `npm run test:e2e` e `npm run test:visual`. O backlog de telas está versionado em `docs/product/BACKLOG-TELAS.md`.
- **Próximo passo:** revisar visualmente `http://localhost:3000/dev/kit` e as telas refatoradas, rodar `npm ci`, `npm run test:integration`, `npm run build`, `npm run test:e2e` e `npm run test:visual`, e então integrar na `main` com `git merge --no-ff feat/design-system-v3-kit-dashboards`.

## Handoff #078 — lapidação telas 2 a 6 e painel flutuante

- **Merge:** PRs #10–#16 na `main` em ordem (CI do GitHub não roda: billing da conta; gates locais verdes antes de cada um). **Thyago decidiu (2026-11-18): sem PR daqui em diante** — commits na branch, gates locais, `git merge --no-ff` na `main` e push.
- **Tela 2 (Visão geral):** "Resultado do salão" em reais inteiros (`moneyInteiro`), cartão da profissional com nome inteiro; mapa de ocupação com escala relativa ao maior valor do período (decisão de Thyago). Ficha atualizada.
- **Tela 3 (Início/Agenda):** "Chegou sem horário" do Início abre o painel da Agenda (`/agenda?acao=chegou-sem-horario`); cabeçalho da coluna sem vínculo; hora cheia some perto da linha "agora"; cancelado/falta sobre horário livre vira faixa estreita listrada (decisão de Thyago).
- **Tela 4 (Fechar comanda):** `fluxo-fechamento` dividido (1.148 → 719 linhas; D1 parcial, só movimento). Falta subir os 29 `useState` para `hooks/use-fechamento.ts`. Gorjeta da gestora segue campo de texto (lab do computador não mostra).
- **Painel lateral:** `SidePanel` flutua do `sm` para cima, como `desk-05` (decisão de Thyago); vale para todos os painéis.
- **Tela 5 (Reserva):** `ReadStateView` aplica `className` também com dados; a margem de carregamento empurrava 64 px a reserva, minha reserva e telas da profissional. Corrigido nas quatro.
- **Tela 6 (Clientes):** removidos números fixos ("186 clientes ativas", `|| 31`, "9 depois de mensagem"); tokens inexistentes (`surface`, `line`, `purple-dark`, `ink-4`) trocados; botão da ficha no rodapé do painel. **Iniciais mantidas** (decisão de Thyago): `Avatar` envia o nome ao dicebear, o que não serve para dado de cliente.
- **Achados abertos:** banco demo com 4 "Bruna Convidada" (sobra do `capture-gestora-desk`) aperta a Agenda; especialidade da profissional não existe no contrato; `text-ink-3` segue pendente.
- **Gates:** `test:arch` 21, vitest 1110, `tsc`, `lint`, `build`, `test:ui` 55, E2E 23/23, visual 3/3.
- **Next Action Prompt:** D1 do fechamento (estado em `hooks/use-fechamento.ts`, E2E `closing-recovery`); refazer notas do `STATUS-TELAS.md`; Mensagens só com spec de produto.

## Handoff #077 — lapidação: passo 0 e moldura (tela 1)

- **Causa do topo desbotado (tela 1 da lapidação):** `.amb` (fundo vivo, `absolute`, `z-index: 0`) era pintado por cima do conteúdo sem posição. O lab usa `.scroll > :not(.amb) { position: relative; z-index: 1 }`. Correção em `src/app/layout.tsx`: conteúdo numa camada `relative z-[1]`; janelas e avisos (portais no `body`) seguem por cima. Vale para todas as telas, não só a profissional.
- **Contraste revelado:** com o fundo atrás, o axe passou a medir o `PillTag` `info` (`purple-d` sobre `purple-50`, 4,25:1) e o E2E `AUD-SERVICOS-PRO` falhou. Novo token `--purple-ink` (#6B52BB, 5,26:1) só nesse texto; `purple-d` dos botões não mudou.
- **`text-ink-3` não alterado:** já existe decisão de Thyago (2026-10-30, comentário em `globals.css`) de manter o valor do lab abaixo de AA. O achado do handoff #072 contradiz essa decisão; pendente de Thyago confirmar se reabre.
- **Passo 0:** 40 capturas novas em `app-shots/` (scripts `capture-shots`, `capture-gestora-desk` com porta 3003 e telas principais por perfil). 45 estados intermediários (janelas, passos de fluxo, sub-seções de configurações) ainda são capturas antigas: não há roteiro automático para eles. Galeria lab × app para Thyago avaliar (artefato privado). Notas do `STATUS-TELAS.md` não foram refeitas: aguardam a avaliação de Thyago na galeria.
- **Gates:** `test:arch` 21, vitest 1106, `tsc`, `lint`, `build`, `test:ui` 55, E2E 23/23, visual 3/3.
- **Next Action Prompt:** Thyago avalia a galeria; refazer as notas do `STATUS-TELAS.md` com a avaliação; decidir `text-ink-3`; seguir a ordem do handoff #074 (tela 2: Financeiro › Visão geral).

## Handoff #076 — limpeza pós-fundação

- **Decisão (Thyago, 2026-11-18):** dado do dia e comandos ficam na `agenda` (spec UI-FUND-04 §C).
- **Removidos (nenhum import):** 9 componentes de `components/ui` (`button`, `calendar`, `carousel`, `chart`, `input-otp`, `table`, `tabs`, `toggle-group`, `toggle`), `shared/session/session-user.ts`, `financeiroReceiptCodecs.ts`, `components/v3/mobile-header.tsx`; pacotes `embla-carousel-react`, `input-otp`, `react-day-picker`, `recharts`.
- **Renomeados:** `fechamento/` `closing-flow` → `fluxo-fechamento`, `closing-recovery-panel` → `painel-recuperacao`, `closing-contract`/`closing-client` → `fechamento-*`; `clientes/` `customers-*`/`use-customers` → `clientes-*`/`use-clientes`. Backend (`src/modules`) fora do escopo.
- **Fotos das telas atuais:** 52 capturas (artefato privado de Thyago) com `db:seed:demo` em 55434; colunas "Bruna Convidada" na agenda são resíduo dos testes de integração no mesmo banco.
- **Arquivos > 400 linhas:** divididos no início da ficha de cada tela, em commit só de reorganização antes do visual.
- **Gates:** `test:arch` 21, vitest 1106, `tsc`, `lint`, `build`, `test:ui` 55, E2E 23/23, visual 3/3.
- **Next Action Prompt:** passo 0 da lapidação (capturas novas + `STATUS-TELAS.md`), contraste de `text-ink-3`, depois moldura da profissional.

## Handoff #075 — `UI-FUND-04` concluída (etapa D)

- **D, uma fatia por área** (`fechamento` → `agenda` → `inicio` → `profissional` → `financeiro` → `clientes` → `cadastros` → `configuracoes` → `reserva` → `onboarding` → `shell`): commit só de `git mv` e depois commit de imports/fachada, gates verdes em cada uma.
- **Números finais `test:ui`:** UI-001 93, UI-002 108, UI-003 98, UI-004 16, UI-006 0, UI-007 0 ciclos, UI-008 0.
- **Mudanças de lugar que não são só movimento:** `buscarHorarios` (agenda/hooks) usado pelo atalho "Próximo horário livre"; `useOnboardingPendente` (inicio/hooks); perfil e ganhos da profissional em `api/` + `hooks/`; parcerias e mês do financeiro em `api/` + `hooks/` (`urlCsvDoMes`); `SalvarSecao` em `configuracoes/model`; logout único `sairDaConta` em `shell/api` (antes duplicado em shell e profissional); `BotaoComando` e painéis com dados ficam em `screens/` (componente não usa hook, UI-008).
- **Decisão (Thyago, 2026-11-18):** dado do dia (`hoje-contract`, `use-hoje`) e comandos ficam na `agenda` em definitivo, porque a agenda celular lê o dia e o grafo põe `inicio` acima de `agenda`. Spec UI-FUND-04 §C atualizada.
- **Não feito (D4, sem corte seguro nesta sessão):** divisão dos 16 arquivos acima de 400 linhas. `closing-flow` (1.149 linhas, 29 estados) precisa de tarefa própria com o E2E `closing-recovery`.
- **Gates finais:** `test:arch` 21, `test:ui` 55, `vitest` 1106, PG 145, `tsc`, `lint`, `build`, E2E 23/23, `test:visual` 3/3.
- **Next Action Prompt:** 1) atualizar Next 16.4.3 → 16.4.6 em branch própria a partir da `main` (decisão de Thyago); 2) tarefa de divisão do `closing-flow`; 3) lapidação pela tabela do handoff #074.

## Handoff #074 — `UI-FUND-04` etapas A–C e lapidação pré-encaminhada

- **Capturas de 02 e 03 aprovadas por Thyago (2026-11-17).** Ambas `done`.
- **A (`e4cb604`, `9506cb2`):** prova por pixel `npm run test:visual` (kit `/dev/kit` 320/390/1180, baseline darwin, fora do CI); codemod `scripts/codemods/ui-tokens.mjs` (testes T3–T7); `globals.css` com `@source not` para testes (texto de exemplo virava CSS inválido). UI-001 1117 → 93, UI-002 144 → 108, UI-003 140 → 98, 0 pixel de diferença.
- **B (`f82dc2d`, `d6fbb0d`):** `closing`→`fechamento`, `customers`→`clientes`, `finance`→`financeiro`. Chaves de comando `closing:` mantidas (R1).
- **E2E independente da hora (`ce7afe3`):** depois das 19h não havia horário livre hoje; `escolherHorario` usa "Próximo horário livre" e AUD-NOVO-SALAO traz o atendimento para hoje.
- **C (`330a36f`):** zero ciclos; `gestora-mobile` removida; UI-006 143 → 43. **Divergência a confirmar:** `hoje-contract`, `use-hoje` e comandos foram para `agenda` (a agenda celular lê o dia; o grafo da spec põe `inicio` acima de `agenda`). `BotaoComando` em `agenda/components` usa hook (UI-008 +2, aceito com motivo; separar apresentação na etapa D).
- **Next.js:** 16.4.3 tem aviso moderado (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8; `unstable_cache` só na vitrine, sem root params). Thyago decidiu: atualizar para 16.4.6 em branch própria a partir da `main` depois da UI-FUND-04.

### Lapidação pré-encaminhada (só depois da UI-FUND-04; uma ficha por tela)

| Ordem | Tela | O que já se sabe | Próximo passo |
| --- | --- | --- | --- |
| 1 | Moldura da profissional (Perfil, Serviços) | Fundo animado desbota o topo do conteúdo nas capturas | Ficha da moldura; medir contraste com o fundo animado parado |
| 2 | Financeiro › Visão geral (sub-visões Serviços, Clientes, Ocupação) | Nota 0 no STATUS-TELAS; backend parcial | Ficha por sub-visão; contrato antes da tela |
| 3 | Início desktop (`desk-01`) e Agenda (`desk-06`, `desk-10`) | Nota 4; diferenças pequenas de tipografia e linha de hora atual | Ficha com captura nova; só tokens da escala |
| 4 | Fechar comanda (`desk-05`) | Nota 4; pílulas de gorjeta/taxa | Junto com a divisão do `closing-flow` (etapa D) |
| 5 | Reserva pública (`cli-01`…`cli-17`) | Nota 4; diferenças visuais finas | Uma ficha para o fluxo inteiro |
| 6 | Clientes (`desk-11`, `desk-12`) | Nota 4 | Ficha com captura nova |
| 7 | Mensagens (`desk-14`…`desk-20`, `gm-05`) | Nota 0; não existe backend | Fora da lapidação: precisa spec de produto antes |
| — | Todas | `STATUS-TELAS.md` está desatualizado | Refazer com as capturas novas no início da lapidação |

## Handoff #073 — `UI-FUND-02` limpeza e Serviços da profissional v3

- **A (remoções):** legado sem rota, `/dashboard` (fora de `access.ts`; `access.test` prova A5), `prisma-retry` e 32 primitivos `components/ui` sem uso (iterado até não sobrar órfão). Testes apagados e cobertura viva (A1): logout por escopo → `shell/__tests__/account-menu.test.ts` + E2E `auth-tenant`; repasse incerto → E2E `finance-repasse-recovery`; P2034/40001 → `shared-foundation.test.ts`; erro nunca vira zero → `to-read-state.test.ts`. `tests/servico-form.test.tsx` também saiu (componente sem uso). Pacotes sem uso não removidos do `package.json`.
- **B (Serviços):** `BR-PRO-004` reescrita; `servicosProfissional.ts` e `PrismaFinanceiroRepository.profissional` usam `ProfissionalServico` com serviço ativo; `features/profissional/{api,model,hooks,components,screens}`; `ShellMe` exportado pela fachada de `shell`; integração `tests/integration/servicos-profissional.test.ts`; E2E `AUD-SERVICOS-PRO` usa conta própria (AUD-SESSAO inativa a profissional principal).
- **Achado para lapidação:** fundo animado da moldura da profissional desbota o conteúdo do topo (Perfil e Serviços).
- **Gates:** `test:arch` 21, `test:ui` 49, `vitest` 1100, PG 145, `tsc`, `lint`, `build`, E2E 23/23.
- **Next Action Prompt:** Thyago aprova capturas de 02 e 03; seguir `UI-FUND-04` etapa A.

## Handoff #072 — `UI-FUND-03` Visão geral só com dados reais

- **Escopo:** [UI-FUND-03](../specs/mvp-v3/ui/fundacao/UI-FUND-03-VISAO-GERAL-REAL.md). `src/features/financeiro/visao-geral/` na estrutura de UI-FUND-01 (`api/`, `hooks/`, `model/`, `components/`, `screens/`, `index.ts`). Ficha: [FICHA-FINANCEIRO-VISAO-GERAL](../specs/mvp-v3/ui/fichas/FICHA-FINANCEIRO-VISAO-GERAL.md) com as pendências de backend.
- **Antecipado de UI-FUND-04 §A.1:** escala `--text-*` em `globals.css` (só acréscimo) e `cn()` com `extendTailwindMerge` — sem isso o tailwind-merge descarta `text-label` ao lado de `text-ink`.
- **Achado para lapidação:** `text-ink-3` (#8A8D96) reprova contraste AA (3,29:1) em todo o app; a Visão geral usa `text-ink-2`. A aba Dia tem contraste reprovado também (coral sobre coral-50).
- **Gates:** `test:arch` 21, `test:ui` 49, `vitest` 1144, `tsc`, `lint`, `build`, E2E 22/22 (`AUD-VISAO-GERAL` novo). Baseline: UI-001 1128, UI-002 173, UI-003 140, UI-004 16, UI-006 143, UI-008 13.
- **Armadilhas:** worktree sem `.env.e2e.local` (copiado do checkout principal); `next build` às vezes para com aviso de segurança do Next e passa na segunda tentativa; `/financeiro` remonta após hidratar, então E2E usa `?aba=painel`.
- **Next Action Prompt:** Thyago aprova capturas (AC-03.5) → marcar `UI-FUND-03` done; depois `UI-FUND-02`.

## Handoff #071 — `UI-FUND-01` metodologia e catraca do front-end

- **Escopo:** [UI-FUND-01](../specs/mvp-v3/ui/fundacao/UI-FUND-01-METODOLOGIA.md) na branch `florianothyago/ui-ux`. Nenhum arquivo de produto alterado (AC-01.5).
- **Entregas:** `scripts/ui-ratchet.mjs` (varredura, lexer de literais/comentários, resolução de `@/` e relativos, grafo de áreas com ciclos por SCC, `--write`, `--allow-increase`); `src/__tests__/ui/design-system-ratchet.test.ts` (18 casos da §6 + 3 contra o repo); baseline `src/__tests__/ui/design-system-baseline.json`; script `test:ui`; passo no job `architecture` do CI; DEC-031 revisada; índice de ADRs; `Technical-Guidelines` §3.3; níveis na ficha; gate em `AGENTS.md` §1.2.
- **Baseline (AC-01.4):** UI-001 1200, UI-002 207, UI-003 189, UI-004 17 arquivos, UI-006 144, UI-008 13 (components importando hooks/`shared/query` em cadastros, configuracoes, customers, finance), ciclo `agenda ↔ closing ↔ gestora-mobile ↔ inicio`.
- **Prova negativa (AC-01.3):** arquivo temporário em `inicio/components` acusou UI-001/002/003/004/006/008; export `agenda → profissional` acusou UI-007; remoção de um hex acusou UI-005. Tudo desfeito.
- **Gates:** `test:arch` 21, `test:ui` 49 (<1 s), `vitest` 1123 PASS / 140 skip, `tsc`, `lint`, `check:plan` PASS.
- **Armadilha:** a worktree estava sem `qrcode`/`svix` e com Prisma client antigo; `npm install` + `npm run db:generate` resolveram.
- **Next Action Prompt:** executar `UI-FUND-02` (aplicar texto novo da `BR-PRO-004` já aprovado) ou `UI-FUND-03`; regravar baseline com `node scripts/ui-ratchet.mjs --write` quando a dívida cair.

## Handoff #070 — Lote 4 (`COR-07`) concluído; Lotes 1..4 entregues e validados

- **Escopo entregue:** Implementação e verificação completa do Lote 4 (`COR-07`: `UX-DECISIONS`, `UI-POLISH`, `AUD-FOLLOWUP` e achados `AUD-07` e `AUD-08`) na branch `codex/auditoria-mvp-20261106`.
- **Entregas realizadas:**
  1. **Acabamento e Responsividade (`AUD-07`):** Componente `SegmentedControl` (`src/components/v3/segmented.tsx`) refatorado com flex-wrap e overflow contido para suportar larguras estreitas de 320px sem vazamento horizontal.
  2. **Mobile Gestora (`AUD-08`):** Restauração do card `Recebido hoje` com dados reais para perfis de gestão (`DONA`, `RECEPCAO`) e normalização do padding inferior mobile (`pb-28`) em `src/features/gestora-mobile/gestora-inicio.tsx`.
  3. **Decisões de Onboarding (`UX-03` / `UX-DECISIONS`):** Inclusão de botão "Pular por agora" nos passos 1-4 gravando `fechou:onboarding-pulado:${salonId} = '1'` em `sessionStorage`; `PortaDoOnboarding` em `src/features/inicio/inicio-page.tsx` respeita esse flag evitando loop; rodapé do Passo 4 com contagem sem papel "assistente".
  4. **Fechamento de Comanda (`UX-04`):** Fluxo no Início desktop confirmado e testado com confirmação em duas etapas (`DetalheAtendimento`).
  5. **Revogação Imediata e Isolamento E2E:** Alinhamento de inativação profissional para resposta imediata HTTP 401; correção do teste `AUD-BORDAS` com isolamento de saldo; otimização de fuso horário IANA em `iana-time.ts` e `PrismaDisponibilidadeV3.ts`.
- **Gates verificados:**
  - `npm run test:arch`: `21 PASS`
  - `npx tsc --noEmit` & `npm run lint`: `PASS`
  - `npx vitest run`: `174 passed`, `1118 tests passed`, `140 skipped`, `0 failed`
  - `npm run test:integration:e2e`: `19 passed`, `143 tests passed`, `0 failed` (PostgreSQL `55435`)
  - E2E Playwright (`node scripts/e2e-postgres.mjs test`): `21 passed (1.0m)`, `0 failed`
- **Relatório detalhado:** [`docs/quality/COR-LOTE-4-2026-11-07.md`](../quality/COR-LOTE-4-2026-11-07.md).

## Handoff #071 — Limpeza Estrutural, Poda de Features Zumbis e Higiene de Resíduos Concluída

- **Escopo entregue:** Higiene estrutural completa do repositório Fechou, eliminando pastas vazias, arquivos transientes, resíduos da Clean Architecture horizontal antiga, features zumbis de frontend em inglês e ponteiros redundantes de documentação (`DEC-024` e `DEC-025`).
- **Entregas realizadas:**
  1. **Remoção de Pastas Vazias e Arquivos Transientes:** Pastas vazias `src/application`, `src/infrastructure`, `.claude`, `../.claude`, `../worktrees/assets` e subpastas vazias `worker-*` de auditoria removidas. Arquivos `bun.lock` (desindexado do Git), `artifacts` e `comparar-lab-app.html` eliminados.
  2. **Eliminação de Resíduos da Clean Architecture Horizontal:** `src/domain/` removida; teste unitário do motor de comissão transferido com 100% de integridade para `src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts`.
  3. **Poda de Features Zumbis de Frontend em Inglês:** Diretórios obsoletos `src/features/{booking, catalog, identity, professional, crm}` podados com zero quebras em rotas ativas ou páginas.
  4. **Consolidação de Documentação:** Removidos ponteiros legados `docs/Decisions.md`, `docs/Current-State.md` e `docs/TAREFAS.md`. Links de documentação atualizados e verificados via `npm run check:plan`.
- **Gates verificados:**
  - `npm run test:arch`: `21 PASS`
  - `npx tsc --noEmit` & `npm run lint`: `PASS` (0 erros)
  - `npm run check:plan`: `PASS`
  - `npx vitest run`: `170 passed`, `1102 tests passed`, `140 skipped`, `0 failed`
  - `node scripts/e2e-postgres.mjs integration`: `19 passed`, `143 tests passed`, `0 failed` (PostgreSQL `55435`)
- **Especificação e Plano:** [`docs/specs/cleanup/CLEANUP-RESIDUOS-2026-11-07.md`](../specs/cleanup/CLEANUP-RESIDUOS-2026-11-07.md) e [`docs/superpowers/plans/2026-11-07-limpeza-residuos-arquiteturais.md`](../superpowers/plans/2026-11-07-limpeza-residuos-arquiteturais.md).

## Próximo Passo

Repositório limpo e 100% aderente ao Monólito Modular com Clean Architecture (`DEC-024`/`DEC-025`). Pronto para commit de higiene e continuidade dos itens do backlog ou refinamento de telas.
