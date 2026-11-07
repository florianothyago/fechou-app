---
title: Estado operacional do MVP
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** indicar a entrega atual e o próximo passo sem repetir execução já comprovada.

## Base e resultado

Checkout `Fechou/app`, branch `codex/auditoria-mvp-20261106`. Lote 1 (`1b405b0`), Lote 2 (`5f839c3` — `COR-01`, `COR-04`, `COR-05`) e Lote 3 (`COR-06` — `INT-01..06` / `AUD-03/04/05/06/10/11`) implementados e comprovados com bateria completa de arquitetura, tipos, testes unitários, integração no PostgreSQL `55435` e E2E no Playwright. `CLAUDE.md` não rastreado preexistente preservado. Sem schema/migration, merge/push/deploy.

- **Lote 1 ([relatório](../quality/COR-LOTE-1-2026-11-06.md)):** Operação pai transacional no fechamento de caixa e na oferta da lista de espera; provas financeiras, calendário (`TMP-03`) e eventos independentes concluídas.
- **Lote 2 ([relatório](../quality/COR-LOTE-2-2026-11-07.md)):** Prontidão pública comercial e de agenda (`COR-01` / `AUD-02`), revogação imediata de sessão e escrita condicional de senha (`COR-04`) e revalidação contínua no canal SSE (`COR-05` / `EVT-05`).
- **Lote 3 ([relatório](../quality/COR-LOTE-3-2026-11-07.md)):** `DetalheAtendimento` sem observação/preço fictícios (`R$ 170`), com estados explícitos de carregamento/erro (`503`) + retentativa e confirmação operacional de cancelamento (`PUT /api/agenda/cancelar`); busca e agendamento de cliente existente pela recepção sem duplicar cadastro (`INT-04`); `/profissional` e `/profissional/ganhos` conectados aos dados reais da API e ao protocolo de recuperação (`command-intent`) sem `R$ 40`/`R$ 220`/`Marina Alves` fixos (`INT-05..06`).
- **Verificação atual:** Arquitetura `21 PASS`; suíte unitária `1115 PASS / 140 SKIP / 0 FAIL` (174 arquivos); PostgreSQL `143 PASS / 0 FAIL` (19 arquivos); tipos/lint/build `PASS`. No Playwright E2E: `cor-prontidao.spec.ts`, `cor-reserva-link.spec.ts`, `cor-eventos.spec.ts`, `AUD-NOVO-SALAO` (`AUD-02`), `AUD-ESCOPO`, `AUD-RECEPCAO` (`AUD-06`), `AUD-DETALHE` (`AUD-03/04/05`) e `AUD-VERDADE` (`AUD-10/11`) aprovados. Resta apenas `UI-POLISH` (`COR-07` / `AUD-TELAS`) após `UX-DECISIONS`.

## Continuidade

- `COR-01`, `COR-02`, `COR-03`, `COR-04`, `COR-05` e `COR-06` estão `done` com aceite técnico local e evidências documentadas.
- `UX-DECISIONS` e `UI-POLISH` (Lote 4 — `COR-07`: acabamento visual e `AUD-07/08`) aguardam decisão de escopo/fluxo com Thyago na [fila](WORK-QUEUE.json).

## Ambiente e limites

Desenvolvimento `3000`/`PG 55434`; testes `3101`/`PG 55435`, PostgreSQL `160015` e `37` migrations alinhadas. Sem seed global/demo/remoto/mensagens reais. Recepção vê itens/preços/total/desconto/gorjeta para cobrar; gestão financeira somente gestora; profissional vê próprios ganhos ([Decisões](../specs/mvp-v3/DECISIONS.md)). Storage, recuperação operacional da gestora, WhatsApp 360dialog e piloto continuam separados e pendentes na fila.
