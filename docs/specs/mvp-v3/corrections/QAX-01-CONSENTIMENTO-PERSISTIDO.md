---
title: QAX-01 - Consentimento persistido
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# QAX-01 — Consentimento persistido

> **Objetivo deste documento:** implementar a prova PostgreSQL de QA-09, preservando BR-CLI-007/008 e as permissões atuais.

Autorização: Thyago pediu detalhar, atualizar specs e implementar os complementos do QA em 2026-11-06. Não muda consentimento, papéis ou envio externo. Fontes: [regras](../../../product/Business-Rules.md), [API](../API-CONTRACTS.md), [diagnóstico](../../../quality/QA-COVERAGE-2026-11-06.md).

| ID | Entrada e prova exigida |
| --- | --- |
| CON-01 | POST autenticado de cuidado com texto e origem balcão: 201; SQL confere texto normalizado, cliente/salão, origem e data entre início/fim da operação. |
| CON-02 | Sem consentimento ou perfil público com cuidado inválido: 400 e nenhuma nova linha/alteração parcial de email ou cuidados existentes. Não chamar validação anterior à transação de prova de rollback SQL. |
| CON-03 | Perfil público com grant assinado da cliente: 200, dados e origem link persistidos; substituição retira cuidados antigos da leitura ativa sem expor outra cliente. |
| CON-04 | Grant de outro salão, token de finalidade errada e tentativa de escolher clienteId no corpo: recusados; perfil/cuidado da vítima inalterados. Grant válido só modifica sua própria cliente. |
| CON-05 | Recepção lê cuidado autorizado sem totalGasto; profissional sem vínculo não lê; resumo público não inclui cuidado, telefone ou nome completo. |
| CON-06 | Remover cuidado pelo comando autorizado o retira da ficha ativa, preservando marcador de remoção e referências; outro salão não remove. |

Implementação: `tests/integration/qa-consentimento.test.ts`, usando fachadas e handlers reais, `customerGrant`/`bookingGrant` e fixtures exclusivas. Código pertinente: `PrismaFichaV3.ts`, `PrismaPerfilPublico.ts`, `ficha-v3.ts` e `perfil-publico.ts` em clientes. Corrigir runtime somente se teste demonstrar divergência do contrato vigente. Sem migration presumida.

Aceite: CON-01..06 executados no alvo E2E 55435 validado, com consulta SQL independente das escritas; nenhuma entrega de código/WhatsApp real, interpretação legal nova ou aceite de produção.

## Evidência da implementação — 2026-11-06

Execução e limites por cenário no [relatório dos complementos](../../../quality/QA-EXTENSIONS-2026-11-06.md). Casos desta spec aprovados; conclusão da tarefa não encerra CORs nem aceita o MVP. Estado e evidências na fila única.
