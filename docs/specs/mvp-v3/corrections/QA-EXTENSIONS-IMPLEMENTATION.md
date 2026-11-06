---
title: Plano de implementação dos complementos QA
updated: 2026-11-06
status: current
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# Complementos QA — plano de implementação

> **Objetivo deste documento:** executar QAX-01..04 autorizadas por Thyago, sem ampliar as decisões abertas das CORs.

**Goal:** comprovar os quatro complementos QA no runtime/banco e corrigir apenas divergências reproduzidas.
**Architecture:** testes usam fachadas e handlers existentes, PostgreSQL exclusivo e SQL independente; configuração de testes e proveniência ficam fora do produto. Sem migrations presumidas.
**Tech Stack:** TypeScript, Vitest, Prisma/PostgreSQL, Playwright para regressão da auditoria quando aplicável.
**Spec:** [QAX-01](QAX-01-CONSENTIMENTO-PERSISTIDO.md), [QAX-02](QAX-02-HISTORICO-E-INATIVACAO.md), [QAX-03](QAX-03-RECORRENCIAS-E-CSV.md), [QAX-04](QAX-04-COBERTURA-E-PROVENIENCIA.md).

## Restrições e revisão

Banco 55435 verificado; sem demo55434/seed global/env remoto/env em logs. Execução sequencial na branch própria já existente. Preservar CLAUDE.md. Não implementar COR-01/04 com política inventada, nem redesenhar UI. Testes novos de comportamento existente podem passar imediatamente: registrar cobertura adicionada, sem fabricar falha. Defeito exige teste vermelho antes de fix.

Revisar entradas: consentimento omitido/grant alheio; histórico com entidades inativas; corrida inativação/reserva; duas recorrências concorrentes/falha parcial; CSV completo e SHA/dirty atuais. Cada caso pertence à QAX indicada e deve ter evidência própria.

## Tarefa 1 — Instrumentação e comando seguro (QAX-04)

- [x] Teste `tests/audit-provenance.test.ts`: repositório temporário limpo/sujo, script com hash alterado e novo commit; SHA corresponde ao git e nenhum conteúdo sensível integra o objeto. Rodar, observar ausência da função (vermelho), implementar `auditProvenance(repoRoot:string, scriptPath:string)` no helper e repetir (verde).
- [x] Incluir o helper na fixture da auditoria no lugar do sourceCommit literal, preservando scriptHash; adicionar flags de coverage e ação integration do runner com argumentos focais/guardas existentes. Atualizar package.json.
- [x] Verificar helper, `db:e2e:verify` e comando de integração; não alterar destino do runner habitual55434.

## Tarefa 2 — Consentimento (QAX-01)

- [x] Criar `tests/integration/qa-consentimento.test.ts` com CON-01..06, handlers reais e consultas independentes; sem mocks de persistência.
- [x] Executar no runner exclusivo; investigar falhas e corrigir somente divergência contratada, com teste vermelho/verde. Registrar se passar sem fix.

## Tarefa 3 — Histórico e inativação (QAX-02)

- [x] Criar `tests/integration/qa-historico-inativacao.test.ts` com HIS-01..04, snapshot durável antes/depois e disputa real.
- [x] Executar no runner exclusivo; corrigir apenas divergência demonstrada; conferir efeito zero da perdedora e acesso histórico autorizado.

## Tarefa 4 — Recorrências/CSV (QAX-03)

- [x] Criar `tests/integration/qa-recorrencias-csv.test.ts` com REC-01..03/CSV-01..02, relógio injetado e parser CSV independente.
- [x] Executar, provar rollback/concorrência e todos os dias/células; corrigir somente defeito reproduzido.

## Fechamento

- [x] Rodar integração completa, arquitetura, suíte comum, tipos, lint e baseline de coverage; ler resultados e registrar limites.
- [x] Revisar o diff contra QAX-01..04 e conferir todas as linhas de aceite. Atualizar fila, specs, STATE/HANDOFF e check:plan; commit local atômico. Nenhum merge/push/deploy.
- [x] E2E completo só se alteração no harness/fixture exigir; manter falhas conhecidas do produto explícitas. Não marcar CORs ou MVP aceitos por completar QAXs.

## Resultado

Quatro tarefas implementadas e verificadas. [Evidência e revisão](../../../quality/QA-EXTENSIONS-2026-11-06.md):17 novos casos de integração e3 de proveniência; fix transacional de despesa comprovado. E2E completo manteve13 PASS/5 FAIL pelos achados anteriores. Plano encerrado como referência, sem despachar CORs pendentes.
