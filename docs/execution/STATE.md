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

Checkout `Fechou/app`, branch `codex/auditoria-mvp-20261106`. Lote 1 (`1b405b0`) e Lote 2 (`COR-01`, `COR-04` e `COR-05`) implementados e comprovados com bateria completa de arquitetura, tipos, testes unitários, integração no PostgreSQL `55435` e E2E focais no Playwright. `CLAUDE.md` não rastreado preexistente preservado. Sem schema/migration, merge/push/deploy.

- **Lote 1 ([relatório](../quality/COR-LOTE-1-2026-11-06.md)):** Operação pai transacional no fechamento de caixa e na oferta da lista de espera; provas financeiras, calendário (`TMP-03`) e eventos independentes concluídas.
- **Lote 2 ([relatório](../quality/COR-LOTE-2-2026-11-07.md)):** Seleção explícita de serviços por profissional no onboarding; prontidão derivada no servidor exigindo ao menos um caminho válido (exceção de sublocada preservada) e listando pendências dos demais serviços; filtro de `salonId` em réguas diretas nas 4 superfícies; revogação de sessão no mesmo segundo via versão (`sessoesValidasDesde` em ms), escrita condicional de reset vinculada ao alvo (`email` e `papel !== 'gestor'`), falha temporária fechada (`503` com `Retry-After: 5`) e revalidação contínua no canal SSE (`EVT-05`).
- **Verificação atual:** Arquitetura `21 PASS`; suíte unitária `1110 PASS / 140 SKIP / 0 FAIL` (174 arquivos); PostgreSQL `143 PASS / 0 FAIL` (19 arquivos); tipos/lint/build `PASS`. No Playwright E2E: `cor-prontidao.spec.ts` (`PR-05`), `cor-reserva-link.spec.ts`, `cor-eventos.spec.ts`, `AUD-NOVO-SALAO` (`AUD-02`) e `AUD-ESCOPO` aprovados. Os 4 cenários de UI (`AUD-RECEPCAO`, `AUD-DETALHE`, `AUD-VERDADE` em `COR-06` e `AUD-TELAS` em `COR-07`) permanecem pendentes para os lotes 3 e 4.

## Continuidade

- `COR-01`, `COR-02`, `COR-03`, `COR-04` e `COR-05` estão `done` com aceite técnico local e evidências documentadas.
- `COR-06` (Lote 3 — integração funcional das telas: `INT-01..06` / `AUD-03/04/05/06/10/11`) está **desbloqueada (`ready`)** na [fila](WORK-QUEUE.json).
- `UI-POLISH` (Lote 4 — `COR-07`) continua bloqueada por `COR-06` e pelas respostas de `UX-DECISIONS`.
- Para manter o consumo de tokens controlado, a execução segue direta (sem loop SDD de subagentes do Superpowers), com testes focais durante os ajustes e bateria única no fechamento de cada lote.

## Ambiente e limites

Desenvolvimento `3000`/`PG 55434`; testes `3101`/`PG 55435`, PostgreSQL `160015` e `37` migrations alinhadas. Sem seed global/demo/remoto/mensagens reais. Recepção vê itens/preços/total/desconto/gorjeta para cobrar; gestão financeira somente gestora; profissional vê próprios ganhos ([Decisões](../specs/mvp-v3/DECISIONS.md)). Storage, recuperação operacional da gestora, WhatsApp 360dialog e piloto continuam separados e pendentes na fila.
