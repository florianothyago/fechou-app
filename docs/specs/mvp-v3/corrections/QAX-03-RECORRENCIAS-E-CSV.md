---
title: QAX-03 - Recorrências e CSV
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# QAX-03 — Recorrências e CSV

> **Objetivo deste documento:** implementar QA-13 com prova real de concorrência, atomicidade e exportação mensal, sem mudar o contrato da planilha.

Fontes: [BR-FIN-014](../../../product/Business-Rules.md), [BE-05](../backend/BE-05-DINHEIRO.md), [API M5](../API-CONTRACTS.md) e [QA](../../../quality/QA-COVERAGE-2026-11-06.md).

| ID | Prova exigida |
| --- | --- |
| REC-01 | Dois processadores no mesmo salão/mês e repetição posterior: uma despesa por recorrência/competência e um evento por despesa. Soma dos resultados criadas igual ao SQL. |
| REC-02 | Falha após primeira despesa dentro da transação: zero despesa/evento persistidos; corrigida a causa de dados de teste, retentativa produz somente os registros esperados. |
| REC-03 | Fevereiro/dia 31, mês seguinte, recorrência variável e inativa: vencimento limitado ao mês; novo mês cria uma vez; variável/inativa não lançam despesa. Outro salão intocado. |
| CSV-01 | GET real JSON/CSV do mês, duas executoras, gorjeta, repasse/estorno e despesas: leitor CSV independente compara todas as células e todos os dias com JSON e totais SQL explícitos; BOM, separador, CRLF, tipo/attachment e negação por papel preservados. |
| CSV-02 | Aspas/ponto-e-vírgula/quebra de linha em texto de entrada não corrompem o relatório. O CSV vigente exporta resumo numérico e série diária, sem nomes/descrições: não adicionar colunas por suposição; conferir essa fronteira. |

Implementação: `tests/integration/qa-recorrencias-csv.test.ts`, instância `DespesasV3` com relógio injetado e `PrismaDespesasV3` real; handler `GET /api/financeiro/mes`. Parser independente apenas nos testes, sem dependência nova. Defeito demonstrado pode ser corrigido no módulo financeiro mantendo atomicidade e eventos.

Aceite: REC-01..03 e CSV-01/02 aprovados no alvo exclusivo, centavos esperados independentes e identidade do banco validada; sem executar cron/processo externo ou mudar política contábil.

## Evidência da implementação — 2026-11-06

Execução e limites por cenário no [relatório dos complementos](../../../quality/QA-EXTENSIONS-2026-11-06.md). Casos desta spec aprovados; conclusão da tarefa não encerra CORs nem aceita o MVP. Estado e evidências na fila única.
