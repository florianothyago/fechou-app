---
id: BE-05
status: specified
date: 2026-10-29
marco: M5
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-05 — Dinheiro: caixa por forma, despesas, repasses e visão geral

Resultado: a gestora fecha o caixa por forma de pagamento, lança despesas (inclusive recorrentes), paga repasses parciais e vê a visão geral e o mês por competência, com números que batem entre si. Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[financeiro](../../../modules/financeiro.md) § Extensão v3; [Business-Rules](../../../product/Business-Rules.md) `BR-FIN-007..014`; [CORE-03](../core/CORE-03-FINANCEIRO-E-LEITURAS.md) (FIN-D) e [CORE-02](../core/CORE-02-TEMPO-E-CAIXA.md); [API-CONTRACTS](../API-CONTRACTS.md) § Financeiro, FIN-SERIES e FIN-MOVEMENTS; PATTERNS 2.16 para os dados que os gráficos pedem.

## Tarefas e aceite

1. **FIN-D — corte financeiro e competência** (CORE-03). AC original.
2. **M5.BE-CAIXA — conferência por forma (absorve CAX-B, encerra D-02):** `FechamentoCaixa` ampliado, `AjusteCaixa`, `/api/financeiro/dia`, `/api/financeiro/fechamento-caixa`. AC: `BR-FIN-011` completo — motivo obrigatório, imutável depois de fechado, pagamento posterior no dia seguinte, comanda aberta como pendência, troco e despesas da gaveta no esperado; evento `caixa.fechado`.
3. **M5.BE-DESPESAS — despesas, recorrentes e mês:** `Despesa`, `DespesaRecorrente`, job diário no fuso do salão, `/api/financeiro/despesas*`, `/api/financeiro/mes` com `?formato=csv`. AC: recorrente fixa lançada uma vez por mês (idempotente); variável só gera lembrete; mês por competência (`BR-FIN-013`); aluguel da sublocada como receita.
4. **M5.BE-REPASSE — parcial e regra por profissional:** valor parcial em `/api/saldos/pagar`, `RegraRepasse`, vencimento para o Início. AC: concorrência sem saldo negativo (`Serializable`); extrato com estorno compensatório (`BR-FIN-008`).
5. **M5.BE-VISAO-GERAL — painel:** `/api/financeiro/visao-geral` (indicadores, acumulado diário + previsão + meta, rankings, clientes novas/retorno, ocupação por hora, despesas por tipo). AC: total do período igual ao do mês; previsão documentada (média por dia útil restante); falha de leitura vira erro, nunca zeros.

## Testes focais
Casos de uso e queries do financeiro; reconciliação SQL no fechamento do marco (PostgreSQL).

## Não escopo
Integração com adquirente/maquininha; nota fiscal.
