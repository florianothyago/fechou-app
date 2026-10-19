---
title: Fechou - Versionamento e privacidade
type: reference
status: current
knowledge_kind: reusable
project: Fechou
updated: 2026-10-19
---

# Versionamento e privacidade

> **Objetivo:** Manter o contexto de engenharia no Git sem publicar credenciais ou dados privados de operação.

O repositório remoto foi verificado como privado em 2026-10-19. Isso não autoriza armazenar segredos nele.

## Versionar

- Código, testes, schema, migrations, configurações sem segredos e exemplos de ambiente com placeholders.
- Arquitetura, APIs, requisitos, regras de negócio, decisões já registradas e contratos das waves.
- Estado de execução, resultados com limites de evidência, pendências e handoff.
- Referências de produto do Fechou, com proveniência e distinção entre histórico e regra vigente.

## Manter local

- `.env` e variantes reais; tokens, chaves privadas, senhas e URLs com credenciais.
- Bancos locais, dumps, backups, exportações de clientes, dados pessoais reais e registros financeiros operacionais.
- Logs, caches, builds, cobertura e metadados locais de agentes (`.maestri/`).
- Documentos privados em `docs/private/` ou `.private/`.

As exclusões estão em `.gitignore`. Arquivos já rastreados não são protegidos retroativamente por uma regra de ignore. Se um segredo for publicado, sua remoção posterior não o revoga.

## Mudança de localização

A documentação antes localizada fora do Git em `Fechou/docs/` passou para `docs/` na raiz do repositório. Na máquina de origem, um symlink mantém o caminho antigo compatível; outro checkout usa somente os caminhos relativos versionados.

As cinco referências de produto importadas do Brain foram revisadas para este escopo. O vault pessoal não foi importado. Os hashes das fontes estão em [IMPORT-PROVENANCE.json](product/reference/IMPORT-PROVENANCE.json).
