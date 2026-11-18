---
lifecycle: active
knowledge_kind: reusable
project: Fechou
updated: 2026-11-17
---

# Fundação do front-end (UI-FUND)

> **Objetivo deste documento:** indicar a ordem, as dependências e o aceite das quatro specs que deixam o front-end com uma estrutura única antes do acabamento visual das telas.

Decisões de Thyago em 2026-11-17: método aceito ("catraca, ficha de tela e prova automática"); estrutura de pastas por área aprovada; nomes de pastas em português; remover dados fictícios da Visão geral; apagar `/dashboard`; refazer `/profissional/servicos` no padrão v3, listando os serviços habilitados (opção a, que muda a `BR-PRO-004`); lapidação visual só depois de 04; executor e revisor Claude Opus 5.5. Ajustes de Thyago às regras: UI-006 com exports explícitos e exceções documentadas; UI-008 por responsabilidade e propriedade; UI-004 como alerta operacional; ficha proporcional à alteração.

## Ordem

| Ordem | Spec | Entrega | Depende de |
| --- | --- | --- | --- |
| 1 | [UI-FUND-01 — Metodologia](UI-FUND-01-METODOLOGIA.md) | Regras escritas (DEC-031 revisada) e verificadas (`test:ui` UI-001..008 com linha de base) | — |
| 2 | [UI-FUND-02 — Limpeza e Serviços v3](UI-FUND-02-LIMPEZA-E-SERVICOS.md) | Código morto e `/dashboard` removidos; `/profissional/servicos` refeita | 01 |
| 3 | [UI-FUND-03 — Visão geral com dados reais](UI-FUND-03-VISAO-GERAL-REAL.md) | Nenhum número fictício no Financeiro › Visão geral | 01 |
| 4 | [UI-FUND-04 — Estrutura e tokens](UI-FUND-04-ESTRUTURA-E-TOKENS.md) | Tokens com prova por pixel; áreas renomeadas e reorganizadas; ciclos zerados | 01, 02, 03 |

02 e 03 são independentes entre si. 04 vem por último porque move arquivos que 02 e 03 alteram.

Depois de 04: lapidação visual tela por tela, com ficha e o lab como referência ([UI-FUND-04 § Depois desta spec](UI-FUND-04-ESTRUTURA-E-TOKENS.md#depois-desta-spec-lapidação)). Em 02 e 03 o visual muda só onde é necessário: tela nova (Serviços) e remoção de dado falso (Visão geral). Isso é correção, não acabamento.

## Regras comuns às quatro

- Branch própria a partir de `main`; um commit por fatia; PR para `main` ao fim de cada spec.
- Refatoração não muda comportamento nem visual. Mudança visual só em 02 (Serviços v3) e 03 (Visão geral), com captura antes/depois para aprovação de Thyago.
- Gates por spec: `npm run test:arch`, `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run check:plan`, `npm run test:ui`, `npm run build`; E2E Playwright (`npm run test:e2e`) ao fim de 02, 03 e de cada etapa de 04.
- Fila: uma tarefa por spec em `docs/execution/WORK-QUEUE.json`; STATE e HANDOFF atualizados ao fim de cada spec.
