---
title: COR-02 - Dinheiro e recuperação
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-02 — Dinheiro e recuperação

> **Objetivo deste documento:** ampliar a prova dos cálculos e operações financeiras vigentes e entregar fontes confiáveis para as telas, sem presumir defeito no cálculo atual.

Execução: Lote 1, frente A. Priorizar FIN-08 no PostgreSQL real; coordenar corte FIN-08/TMP-07 com COR-03 e alterações na outbox com COR-05. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Contratos e caminhos

[Regras comuns](README.md), [BE-04](../backend/BE-04-ATENDIMENTO.md), [BE-05](../backend/BE-05-DINHEIRO.md), [API M4/M5](../API-CONTRACTS.md) e [REM-001E](../../transactions/REM-001E.md). Entradas HTTP em reais BRL; persistência e reconciliação em centavos. Não alterar percentuais, base bruta, gorjeta ou política de estorno para acomodar teste.

Revisar os contratos/implementações em `src/modules/financeiro/domain/comissao/ComissionEngine.ts`, `src/modules/financeiro/application/use-cases/ClosingProjection.ts`, `src/modules/financeiro/infrastructure/PrismaFinanceiroTx.ts`, `PrismaGanhosProfissional.ts`, `PrismaRepassesV3.ts`, `PrismaCaixaV3.ts` e codecs de recibos. Rotas: `/api/atendimentos/previa`, `/api/atendimentos/fechar`, `/api/atendimentos/[id]/fechamento`, `/api/profissional/ganhos`, `/api/saldos/pagar` e leituras financeiras da gestora.

## Matriz mínima de validação

| ID | Entrada/condição | Verificação |
| --- | --- | --- |
| FIN-01 | Serviço sem/com adicionais, desconto zero/no limite permitido/inválido | Prévia e fechamento seguem a mesma regra; soma das parcelas reconcilia em centavos |
| FIN-02 | Valor que gera arredondamento, gorjeta zero/positiva | Resíduo segue regra existente; gorjeta vai integralmente à executora; sem perda de centavos |
| FIN-03 | Comissionada e sublocada, variações permitidas de `geraFinanceiro` | Cobrança e ledger correspondem ao contrato de cada vínculo; sem comissão artificial |
| FIN-04 | Réguas A/B/C vigentes e beneficiário inválido/de outro salão | Distribuição autorizada; entrada inválida não cria pagamento, ledger, saldo ou recibo |
| FIN-05 | Prévia superada, repetição, corpo alterado e resposta perdida | 409 quando aplicável; replay devolve recibo original antes de recalcular; escrita única |
| FIN-06 | Repasse parcial, total, zero/negativo/acima do saldo e concorrente | Sem saldo negativo/duplicação; SQL confere saldo e movimentos |
| FIN-07 | Estorno autorizado, repetido e de linha já compensada | Compensação sem reescrever histórico; repetição não duplica; regras atuais preservadas |
| FIN-08 | Caixa por forma, diferença, motivo e movimento após corte | Snapshot imutável; totais reconciliados; competência e recebimento separados (COR-03) |
| FIN-09 | Gestora, recepção, profissional própria/alheia | Projeções explícitas no servidor; recepção cobra sem receber divisão/saldos/gestão financeira |
| FIN-10 | Ganhos vazios/com pagamento, leitura 503 e comanda recuperada | Zero somente quando comprovado; erro explícito; contexto de preço não é recibo de pagamento |

São classes obrigatórias, não produto cartesiano completo. Cada linha deve ganhar fixtures com entradas e resultados numéricos explícitos calculados pela regra documentada, sem usar a função testada para fabricar o esperado. Mapear combinações não exercitadas e bloqueios reais.

## Execução e aceite

- Aproveitar `tests/financial-preview.test.ts`, `tests/fechar-atendimento.test.ts`, `tests/saldos-pagar.test.ts`, `tests/repasses-v3.test.ts`, `tests/financial-cash-cutoff-v3.test.ts`, `tests/integration/financial.test.ts` e `tests/e2e/finance-repasse-recovery.spec.ts` antes de duplicar casos.
- Preparar casos faltantes, provar no PostgreSQL os efeitos e a ausência de novas escritas nos erros/replays, confrontar as respostas HTTP com consulta independente e registrar centavos esperados/observados.
- Se um teste revelar defeito, corrigir somente sua causa dentro do contrato vigente e registrar a mudança. Ambiguidade de negócio bloqueia o caso; não escolher nova regra.
- Saída: matriz FIN-01..10 vinculada a testes/resultados e contratos consumíveis por COR-06. AUD-04/10/11 só encerram quando a tela também satisfizer COR-06.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-05, QA-06 e QA-13. Recomendações desta COR continuam pendentes; complementos QAX têm evidência própria no README.

Há provas reais de fechamento, repasse, estorno e recibos, e testes de arredondamento já existentes; preservá-los. Falta levar as combinações fracionárias selecionadas até ledger/saldo/recibo no PostgreSQL e conciliar caixa por forma no corte real. Recorrência com dois workers e CSV completo são complementos detalhados em QAX-01..03 (ver README), não escopo ampliado silenciosamente.

## Aceite técnico local em 2026-11-07

FIN-01..10 mapeados e reconciliados no [relatório](../../../quality/COR-LOTE-1-2026-11-06.md), com limites por classe de prova. Correção transacional do caixa e provas de valores, cinco formas, rollback, replay, repasse, estorno, projeção por papel e corte verificadas; revisão separada sem achado bloqueante. Aceite desta COR não encerra AUD-04/10/11 de COR-06 nem representa aceite visual ou implantação. Bateria Chromium15 PASS/5 FAIL nas jornadas já registradas em COR-01/06/07; recuperação financeira passa.
