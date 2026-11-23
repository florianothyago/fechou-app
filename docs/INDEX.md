---
title: Índice da documentação do Fechou
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# Índice da documentação do Fechou

> **Objetivo:** orientar a leitura mínima por tarefa. Histórico e contratos de referência têm funções diferentes.

## Retomar trabalho

[AGENTS](../AGENTS.md) → [execução vigente](execution/README.md) → [STATE](execution/STATE.md) → [último HANDOFF](execution/HANDOFF.md) → [fila](execution/WORK-QUEUE.json). Abra apenas os contratos indicados na tarefa. `npm run check:plan` valida fila e links ativos.

## Produto e contratos

- [PRD](product/PRD.md), [regras de negócio](product/Business-Rules.md), [ADRs](adr/README.md).
- [Contratos e critérios do MVP v3](specs/mvp-v3/README.md): API, decisões, UI/backend, integração e operação.
- [Correções COR-01..07](specs/mvp-v3/corrections/README.md): escopo, ordem e rastreabilidade da continuação após a auditoria.
- [Docker local](reference/DOCKER-LOCAL.md): ambiente isolado para aprender e testar.
- [Verificação manual da API](reference/API-MANUAL.md): navegador, login por cookie, cURL e resultados esperados por papel.
- [Diagnóstico de cobertura QA](quality/QA-COVERAGE-2026-11-06.md): jornadas, asserções, provas e lacunas priorizadas; recomendações vinculadas às CORs.
- [Complementos QA implementados](quality/QA-EXTENSIONS-2026-11-06.md): consentimento, histórico, recorrências/CSV, fix de despesas e baseline de cobertura.
- [Arquitetura](Architecture.md), [diretrizes](Technical-Guidelines.md), [testes](Testing.md), [banco local](Local-Database.md), [privacidade](Repository-Privacy.md).
- Módulos: [shared](modules/shared.md), [identidade](modules/identidade.md), [catálogo](modules/catalogo.md), [clientes](modules/clientes.md), [agenda](modules/agenda.md), [financeiro](modules/financeiro.md), [comunicação](modules/comunicacao.md).
- [Lab e inventário de UI](prototypes/ui-exploration-20261028/INVENTORY-V3.md), [cartões de stack](reference/ui-stack-v3/README.md).

## Manutenção e histórico

- [Ciclo de vida documental](Documentation-Model.md): atualizar especificações e execução a cada entrega, sem inflar a leitura de boot.
- [Arquivo histórico](archive/execution-2026-11-05/README.md): auditorias, planos, estados, filas e evidências anteriores. Não executar suas próximas ações como se fossem atuais.
- Brain é contexto privado complementar; contratos necessários ao desenvolvimento ficam neste repositório. Referências importadas em [product/reference](product/reference/README.md) preservam a origem e não criam novas aprovações.
