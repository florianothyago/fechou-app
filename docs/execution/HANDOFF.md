---
title: Última passagem de bastão
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Última passagem de bastão

> **Objetivo:** registrar o fechamento técnico do Lote 2 (`COR-01`, `COR-04` e `COR-05`) e preparar o início direto do Lote 3 (`COR-06`).

## Handoff #068 — Lote 2 (`COR-01`, `COR-04`, `COR-05`) concluído; `COR-06` liberada

- **Escopo entregue:** Fechamento completo do Lote 2 na branch `codex/auditoria-mvp-20261106` sem subagentes adicionais, resolvendo todos os pontos da revisão estática de prontidão (`COR-01`) e sessões/canal ao vivo (`COR-04` + `EVT-05`).
- **Correções finais aplicadas antes dos gates:**
  1. `PrismaIdentidadeRepository.resetPassword` e `IdentidadeUseCases.acceptInvite` agora vinculam o `updateMany` condicional também ao `email` normalizado e `papel: { not: 'gestor' }`, impedindo corrida caso o alvo mude entre validação do token e cálculo do hash bcrypt (provado no PostgreSQL em `cor-sessoes-characterization.test.ts`).
  2. `configuracoes-client.ts` normaliza `entityName: undefined` no fallback de string de `pendencias`, eliminando o erro de compilação TypeScript em `secao-pendencias.tsx`.
  3. Mocks de testes unitários legados (`route.test.ts` de eventos, `fid02-ausencias.test.ts`, `vitrine-v3.test.ts`, `login.test.ts`, `recepcionista-v3.test.ts` e `configuracoes.test.tsx`) alinhados aos novos contratos de leitura de sessão, `503` em falha de banco e lista dinâmica de pendências.
- **Gates verificados:**
  - `npm run test:arch`: `21 PASS`
  - `npx tsc --noEmit`: `PASS`
  - `npm run lint`, `npm run check:plan` e `git diff --check`: `PASS`
  - `npx vitest run`: `174 passed`, `1110 tests passed`, `140 skipped`, `0 failed`
  - `npm run test:integration:e2e`: `19 passed`, `143 tests passed`, `0 failed` (PostgreSQL `55435`)
  - `npm run test:e2e`: `cor-prontidao.spec.ts` (`PR-05`), `cor-reserva-link.spec.ts`, `cor-eventos.spec.ts`, `AUD-NOVO-SALAO` (`AUD-02`) e `AUD-ESCOPO` todos `PASS` no Chromium.
- **Relatório detalhado:** [`docs/quality/COR-LOTE-2-2026-11-07.md`](../quality/COR-LOTE-2-2026-11-07.md).
- **Fila atualizada:** `COR-01`, `COR-04` e `COR-05` marcadas como `done`; `COR-06` desbloqueada (`ready`).

## Next Action Prompt (Lote 3 — `COR-06`)

Executar `COR-06` ([`docs/specs/mvp-v3/corrections/COR-06-INTEGRACAO-FUNCIONAL.md`](../specs/mvp-v3/corrections/COR-06-INTEGRACAO-FUNCIONAL.md)) diretamente sem subagentes SDD para manter o consumo de tokens baixo:
1. **Frente A (`INT-01..03` / `AUD-03/04/05`):** Em `src/features/inicio/detalhe-atendimento.tsx` e `comandos-agenda.tsx`, remover observação/preço fictícios (`R$ 170`), usar estados explícitos de carregamento/erro (`503` com retentativa) e conectar a confirmação de cancelamento ao comando real autorizado.
2. **Frente B (`INT-04` / `AUD-06`):** Em `src/features/agenda/cliente-picker.tsx` e `use-agenda-dados.ts`, habilitar pesquisa e seleção de cliente existente pela recepção sem duplicar cadastro.
3. **Frente C (`INT-05..06` / `AUD-10/11`):** Em `src/features/profissional/inicio-profissional.tsx` e `ganhos-profissional.tsx`, substituir valores fixos (`R$ 40` / `R$ 220` / `Marina Alves`) pelos dados reais da API e verificar pendência de fechamento pelo protocolo de recuperação (`command-intent`) com recibo autoritativo.
4. Comprovar com testes unitários e E2E (`AUD-DETALHE`, `AUD-RECEPCAO` e `AUD-VERDADE`).
