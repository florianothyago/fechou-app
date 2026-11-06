---
title: Catálogo de contratos e aceites do MVP v3
updated: 2026-11-06
status: current
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# Catálogo de contratos e aceites do MVP v3

> **Objetivo:** localizar contratos e critérios preservados. A [fila vigente](../../execution/WORK-QUEUE.json) define trabalho pendente; esta pasta não é fila de despacho.

## Como interpretar

`lifecycle: reference` preserva um contrato/critério para manutenção e regressão. Não significa que todas as fatias foram implementadas ou aceitas. `lifecycle: active` identifica uma instrução em uso. Propostas e decisões dentro dos documentos mantêm seus estados originais; seções v3 e decisões datadas posteriores indicam alterações, sem converter propostas em aprovação.

- [API](API-CONTRACTS.md), [decisões](DECISIONS.md), [árvore de desvios](DECISOES-ARVORE.md) e [rastreabilidade](TRACEABILITY.md): referências, com registros datados. A matriz de rastreabilidade anterior não substitui o estado da fila atual.
- [Correções e validação](corrections/README.md): pacote ativo COR-01..07, backend/contratos primeiro, integração funcional depois e UI/UX por último. A fila indica decisões e bloqueios.
- [Auditoria de aceitação](ACCEPTANCE-AUDIT.md): contrato de referência da auditoria entregue, com evidências e limites preservados.
- [Operações](operations/OPS-03-IMPLANTACAO-NO-SALAO.md) e [integração n8n](integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md): incluem trabalho ainda pendente. Decisão de fornecedor não comprova envio real.
- [Contrato transacional REM-001E](../transactions/REM-001E.md): preservado como referência técnica.
- [Cartões de tecnologia](../../reference/ui-stack-v3/README.md): apoio de consulta, sem exigir leitura em todo boot.

## Contratos por área

### architecture

- [ARC-00-TRANSACTION-PORTS](architecture/ARC-00-TRANSACTION-PORTS.md)
- [ARC-01-FINANCEIRO](architecture/ARC-01-FINANCEIRO.md)
- [ARC-02-AGENDA](architecture/ARC-02-AGENDA.md)
- [ARC-03-IDENTIDADE-CATALOGO-CLIENTES](architecture/ARC-03-IDENTIDADE-CATALOGO-CLIENTES.md)
- [ARC-04-COMUNICACAO](architecture/ARC-04-COMUNICACAO.md)
- [ARC-05-INTEGRACAO-E-SENTINELAS](architecture/ARC-05-INTEGRACAO-E-SENTINELAS.md)

### core

- [CORE-01-IDENTIDADE-E-PRONTIDAO](core/CORE-01-IDENTIDADE-E-PRONTIDAO.md)
- [CORE-01-SUPABASE-RESEND-BACKLOG](core/CORE-01-SUPABASE-RESEND-BACKLOG.md)
- [CORE-02-TEMPO-E-CAIXA](core/CORE-02-TEMPO-E-CAIXA.md)
- [CORE-03-FINANCEIRO-E-LEITURAS](core/CORE-03-FINANCEIRO-E-LEITURAS.md)
- [CORE-04-AGENDA-E-COMUNICACAO](core/CORE-04-AGENDA-E-COMUNICACAO.md)

### backend

- [BE-01-BASE](backend/BE-01-BASE.md)
- [BE-02-AGENDA-E-BALCAO](backend/BE-02-AGENDA-E-BALCAO.md)
- [BE-03-RESERVA-PUBLICA](backend/BE-03-RESERVA-PUBLICA.md)
- [BE-04-ATENDIMENTO](backend/BE-04-ATENDIMENTO.md)
- [BE-05-DINHEIRO](backend/BE-05-DINHEIRO.md)
- [BE-06-CLIENTES-E-MENSAGENS](backend/BE-06-CLIENTES-E-MENSAGENS.md)
- [_COMUM](backend/_COMUM.md)

### ui

- [UI-00-FUNDACAO-E-CONTRATOS](ui/UI-00-FUNDACAO-E-CONTRATOS.md)
- [UI-00A-COMMAND-INTENT](ui/UI-00A-COMMAND-INTENT.md)
- [UI-00D-DESIGN-SYSTEM-V3](ui/UI-00D-DESIGN-SYSTEM-V3.md)
- [UI-01-CONTA-ONBOARDING-E-CATALOGO](ui/UI-01-CONTA-ONBOARDING-E-CATALOGO.md)
- [UI-02-RESERVA-E-GESTAO-PUBLICA](ui/UI-02-RESERVA-E-GESTAO-PUBLICA.md)
- [UI-03-AGENDA-GESTORA-E-DASHBOARD](ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md)
- [UI-04-PORTAL-PROFISSIONAL](ui/UI-04-PORTAL-PROFISSIONAL.md)
- [UI-05-FECHAMENTO-COMPARTILHADO](ui/UI-05-FECHAMENTO-COMPARTILHADO.md)
- [UI-06-FINANCEIRO-CAIXA-E-REPASSES](ui/UI-06-FINANCEIRO-CAIXA-E-REPASSES.md)
- [UI-07-CLIENTES-RETENCAO-E-COMUNICACAO](ui/UI-07-CLIENTES-RETENCAO-E-COMUNICACAO.md)
- [UI-08-CONFIGURACOES-E-INTEGRACOES](ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md)
- [UI-STACK-V3](ui/UI-STACK-V3.md)

### integration

- [INT-01-N8N-WHATSAPP-E-CHATBOT](integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md)

### operations

- [COMMERCIAL-BRIEF](operations/COMMERCIAL-BRIEF.md)
- [OPS-01-DEPENDENCIAS-E-CI](operations/OPS-01-DEPENDENCIAS-E-CI.md)
- [OPS-02-EVIDENCIAS-E-OPERACAO](operations/OPS-02-EVIDENCIAS-E-OPERACAO.md)
- [OPS-03-IMPLANTACAO-NO-SALAO](operations/OPS-03-IMPLANTACAO-NO-SALAO.md)
- [OPS-04-PRIMEIRO-CLIENTE-E-RECEITA](operations/OPS-04-PRIMEIRO-CLIENTE-E-RECEITA.md)
- [PILOT-ENVIRONMENT](operations/PILOT-ENVIRONMENT.md)
- [WORKER-RUNBOOK](operations/WORKER-RUNBOOK.md)
