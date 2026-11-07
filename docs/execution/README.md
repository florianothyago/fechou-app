---
title: Execução vigente
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# Execução vigente

> **Objetivo:** indicar a leitura mínima para retomar o MVP sem repetir planos encerrados.

1. Leia [STATE](STATE.md): fatos atuais, evidências e limites.
2. Leia [HANDOFF](HANDOFF.md): somente a última passagem de bastão.
3. Consulte [WORK-QUEUE.json](WORK-QUEUE.json): pendências, dependências e bloqueios atuais.
4. Abra só a especificação indicada na tarefa e as decisões aplicáveis no [catálogo de contratos](../specs/mvp-v3/README.md).

`npm run check:plan` confere a fila e links da documentação ativa. Estar na fila não autoriza mudanças além do pedido do usuário. Tarefas prontas não dispensam aprovação quando a especificação ou uma decisão humana ainda não estiver fechada.

## Separação de responsabilidades

- Execução: estes quatro arquivos. Não acumular cursores antigos nem logs de todas as sessões.
- Contratos e aceites: [docs/specs](../specs/mvp-v3/README.md), [módulos](../modules/shared.md), [produto](../product/PRD.md) e [ADRs](../adr/README.md).
- Tecnologia de interface: [referências de stack](../reference/ui-stack-v3/README.md).
- Planos antigos e evidências datadas: [arquivo histórico](../archive/execution-2026-11-05/README.md). Não é fila de trabalho.
- Regra de manutenção: [ciclo de vida das especificações](../Documentation-Model.md#ciclo-de-vida-das-especificações-e-execução).

O relatório de auditoria foi entregue; o [pacote COR-01..07](../specs/mvp-v3/corrections/README.md) organiza a continuação: backend/contratos, integração funcional e UI/UX. Consulte os bloqueios na fila. Não reexecutar M1/waves porque aparecem abertos no snapshot antigo.
