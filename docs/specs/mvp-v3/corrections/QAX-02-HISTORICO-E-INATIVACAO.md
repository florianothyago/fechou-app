---
title: QAX-02 - Histórico e inativação
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# QAX-02 — Histórico e inativação

> **Objetivo deste documento:** implementar QA-10, provando preservação financeira/histórica e disputa entre inativação e novo agendamento.

Fontes: [BR-CAD-004/BR-CLI-005](../../../product/Business-Rules.md), [COR-01](COR-01-PRONTIDAO-E-HABILITACOES.md), [COR-04](COR-04-SESSOES-E-ISOLAMENTO.md) e [QA](../../../quality/QA-COVERAGE-2026-11-06.md). A autorização é a implementação dos complementos solicitada por Thyago; não autoriza reabrir acesso da profissional inativa ou ficha ativa de cliente inativa.

| ID | Prova exigida |
| --- | --- |
| HIS-01 | Fechar atendimento com adicional e gorjeta; capturar pagamento, ledger, saldo, recibo e histórico da gestora. Inativar serviço/adicional/profissional pelos comandos existentes; preparar cliente inativa diretamente na fixture, pois não existe comando atual para isso. Registros financeiros e referências permanecem iguais. Não declarar jornada de inativação da cliente pela API como comprovada. |
| HIS-02 | Gestora recupera recibo/histórico financeiro após inativação; listas ativas deixam de oferecer entidades; nova reserva com cada entidade inativa é negada sem novo recibo/evento. Ficha de cliente inativa continua negada conforme contrato atual. |
| HIS-03 | Serviço sem pendência disputa inativação com novo agendamento na mesma instância PostgreSQL: uma das operações é recusada; nunca serviço inativo com nova reserva ativa criada pela disputa. Conferir estado final, recibo/outbox e ausência de efeito parcial da perdedora. |
| HIS-04 | Outro salão não inativa entidades nem recebe histórico/recibo; profissional inativa não recupera acesso por ter histórico. |

Implementação: `tests/integration/qa-historico-inativacao.test.ts`; fachadas catálogo/agenda/clientes/financeiro, fixture própria e SQL antes/depois. Não alterar regras de prontidão/habilitação da COR-01. Caso a corrida revele defeito, corrigir no módulo dono com transação Serializable, sem exclusão física ou alteração do histórico.

Aceite: HIS-01..04 comprovados no PostgreSQL exclusivo; declarar exatamente quais leituras históricas foram exercitadas. Não prometer todas as telas/relatórios por associação.

## Evidência da implementação — 2026-11-06

Execução e limites por cenário no [relatório dos complementos](../../../quality/QA-EXTENSIONS-2026-11-06.md). Casos desta spec aprovados; conclusão da tarefa não encerra CORs nem aceita o MVP. Estado e evidências na fila única.
