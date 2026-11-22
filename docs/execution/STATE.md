---
title: Estado operacional do MVP
updated: 2026-11-18
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** indicar a entrega atual e o próximo passo sem repetir execução já comprovada.

## Base e resultado

Checkout `Fechou/app`, branch `main` consolidada via merge commit `0fc7b45` (trazendo todos os commits da branch `codex/auditoria-mvp-20261106`). Lote 1 (`1b405b0`), Lote 2 (`5f839c3`), Lote 3 (`ce3d27a`) e Lote 4 (`dc55160` — `COR-07`, `UX-DECISIONS`, `UI-POLISH`, `AUD-FOLLOWUP`) implementados, comprovados e mesclados com bateria completa de arquitetura, tipos, testes unitários, integração no PostgreSQL `55435` e E2E no Playwright. `CLAUDE.md` não rastreado preexistente preservado.

- **Lote 1 ([relatório](../quality/COR-LOTE-1-2026-11-06.md)):** Operação pai transacional no fechamento de caixa e na oferta da lista de espera; provas financeiras, calendário (`TMP-03`) e eventos independentes concluídas.
- **Lote 2 ([relatório](../quality/COR-LOTE-2-2026-11-07.md)):** Prontidão pública comercial e de agenda (`COR-01` / `AUD-02`), revogação imediata de sessão e escrita condicional de senha (`COR-04`) e revalidação contínua no canal SSE (`COR-05` / `EVT-05`).
- **Lote 3 ([relatório](../quality/COR-LOTE-3-2026-11-07.md)):** `DetalheAtendimento` sem observação/preço fictícios (`R$ 170`), com estados explícitos de carregamento/erro (`503`) + retentativa e confirmação operacional de cancelamento (`PUT /api/agenda/cancelar`); busca e agendamento de cliente existente pela recepção sem duplicar cadastro (`INT-04`); `/profissional` e `/profissional/ganhos` conectados aos dados reais da API e ao protocolo de recuperação (`command-intent`) sem dados fixos (`INT-05..06`).
- **Lote 4 ([relatório](../quality/COR-LOTE-4-2026-11-07.md)):** Acabamento visual responsivo de 320px sem overflow (`AUD-07`), card `Recebido hoje` restaurado na visão mobile da gestora (`AUD-08`), onboarding com "Pular por agora" em sessionStorage e equipe sem assistente (`UX-03`), fechamento de comanda no Início com confirmação em duas etapas (`UX-04`), revogação imediata HTTP 401 de sessão profissional e otimização de fuso civil IANA.
- **Verificação na main:** Arquitetura `21 PASS`; suíte unitária `1102 PASS / 140 SKIP / 0 FAIL` (170 arquivos); PostgreSQL `143 PASS / 0 FAIL` (19 arquivos); tipos/lint/plan `PASS`. Todos os testes e portões aprovados.
- **Limpeza Arquitetural e Higiene de Resíduos (2026-11-07):** Resíduos de Clean Architecture horizontal (`src/application`, `src/infrastructure`, `src/domain`) eliminados com sucesso; teste de motor de comissão realocado para `src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts`; 5 features zumbis de frontend em inglês (`booking`, `catalog`, `identity`, `professional`, `crm`) podadas; documentação consolidada eliminando ponteiros redundantes (`docs/Current-State.md`, `docs/Decisions.md`, `docs/TAREFAS.md`); `bun.lock` desindexado e pastas vazias podadas, preservando integralmente o acervo de auditoria visual (`auditoria-20261104/`).

## Continuidade

- **Fundação do front-end (`UI-FUND`, branch `florianothyago/ui-ux`, 2026-11-17):** `UI-FUND-01` entregue — `npm run test:ui` (catraca `UI-001..008`, [DEC-031](../adr/DEC-031-Metodo-de-Telas-Catraca-Ficha-e-Prova.md)) com baseline UI-001 1200, UI-002 207, UI-003 189, UI-004 17, UI-006 144, UI-008 13 e 1 ciclo. `UI-FUND-03` implementada (Visão geral só com dados reais; aguarda aprovação das capturas). `UI-FUND-01..04` concluídas. Próximas: atualização do Next 16.4.6 (branch própria) e lapidação por tela (handoff #074/#075), depois `UI-FUND-04`; lapidação visual só após 04. `BR-PRO-004` nova aprovada por Thyago (aplicar em 02).
- **Design System v3 Kit & Dashboards (`feat/design-system-v3-kit-dashboards`, 2026-11-18, Handoff #079):** entregue a biblioteca `src/components/v3/` (`/dev/kit` vivo com blocos compostos e gráficos editoriais), enriquecimento real de `Visão Geral`, `Mês`, `Dia`, `Portal da Profissional` (`Ganhos` e hero `Início`) e `Clientes`, correções pós-revisão de branch (`percentualC`, janela civil em `GanhosProfissional`, zero fallback em `calcularJanelaOciosa`, âncora `ano` e `RevenueSplitArc`), e nova baseline `test:ui` (`UI-001: 87`, `UI-002: 102`, `UI-003: 98`, `UI-004: 15`, `UI-006: 0`, `UI-008: 0`, `0` ciclos). Adiado para onda seguinte: refatoração de `Início` (`src/features/inicio/`), `Agenda` (`src/features/agenda/`), `NextClientCard` no início da profissional e `vitest-axe`. Aguarda inspeção visual em `/dev/kit`, `npm ci` (`node_modules/next` `16.4.3 -> 16.4.6`), `npm run test:integration`, `npm run build`, `npm run test:e2e`, `npm run test:visual` e merge `--no-ff` para `main`.

- Todos os pacotes de engenharia e produto do plano de auditoria (`COR-01` a `COR-07`, `UX-DECISIONS`, `UI-POLISH` e `AUD-FOLLOWUP`) e a higiene estrutural/arquitetural estão concluídos (`done`) na `main`.
- Por decisão de Thyago em 2026-11-07, os itens de infraestrutura externa e preparação de campo (`STORAGE`, `WA-PILOT`, `GESTORA-RECOVERY` e `PILOT`) permanecem organizados no **backlog** aguardando a etapa de ativação no Salão Piloto.

## Ambiente e limites

Desenvolvimento `3000`/`PG 55434`; testes `3101`/`PG 55435`, PostgreSQL `160015` e `37` migrations alinhadas. Sem seed global/demo/remoto/mensagens reais. Recepção vê itens/preços/total/desconto/gorjeta para cobrar; gestão financeira somente gestora; profissional vê próprios ganhos ([Decisões](../specs/mvp-v3/DECISIONS.md)). Storage, recuperação operacional da gestora, WhatsApp pela Evolution API ([DEC-032](../adr/DEC-032-WhatsApp-via-Evolution-API.md); piloto começa com `wa.me`) e piloto continuam separados e pendentes na fila.
