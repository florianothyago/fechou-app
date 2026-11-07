---
title: QAX-04 - Cobertura e proveniência dos testes
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# QAX-04 — Cobertura e proveniência

> **Objetivo deste documento:** implementar QA-14, medindo todo o código src e registrando a versão efetivamente testada sem publicar dados sensíveis.

| ID | Prova exigida |
| --- | --- |
| MET-01 | Cobertura inclui features, proxy e pages TS/TSX; exclui testes e declarações. Executar baseline completa, registrar percentuais/denominador e limites sem inventar meta de aprovação. |
| MET-02 | Artefato de auditoria usa SHA real do checkout, indicador dirty e hash SHA-256 do script. Teste em repositório temporário prova mudança de commit e de conteúdo; não publica diff, env, cookies ou segredos. Base de produto histórica permanece separada do SHA atual. |
| MET-03 | Runner E2E oferece comando explícito de integração no banco 55435 após validação de identidade e migrations alinhadas; habilita opt-in, sem migrar/resetar/usar demo. Seleção focal por nome via `-t`; caminho adicional é união com a pasta e não restringe a um arquivo (limitação conhecida). |

Implementação: `vitest.config.ts`, `tests/helpers/audit-provenance.ts`, `tests/audit-provenance.test.ts`, `tests/e2e/auditoria-mvp.spec.ts`, `scripts/e2e-postgres.mjs` e `package.json`. A execução de coverage continua distinta do teste comum; não impor threshold/engine/provedor externo sem escolha explícita.

Aceite: MET-01..03 executados; comandos documentados em Testing; histórico original de evidências preservado. A métrica descreve linhas/branches exercitados, não qualidade ou prontidão do MVP.

## Evidência da implementação — 2026-11-06

Execução e limites por cenário no [relatório dos complementos](../../../quality/QA-EXTENSIONS-2026-11-06.md). Casos desta spec aprovados; conclusão da tarefa não encerra CORs nem aceita o MVP. Estado e evidências na fila única.
