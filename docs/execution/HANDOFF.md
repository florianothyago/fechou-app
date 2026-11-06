---
title: Última passagem de bastão
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Última passagem de bastão

> **Objetivo:** registrar a última entrega e a próxima ação, sem acumular instruções históricas.

## Handoff #060 — 2026-11-06

- Pedido: auditar jornadas/permissões/dinheiro antes das correções; ampliar casos de borda e explicar como conferir diretamente a API.
- Entrega: [relatório com 11 achados e matriz](../archive/AUDIT-MVP-2026-11-06.md), [script Playwright](../../tests/e2e/auditoria-mvp.spec.ts), [guia manual API](../reference/API-MANUAL.md) e auxiliar de login por cookie. Relatório também em `Fechou/auditoria-20261104/falhas.md`; evidências finais em `execucao-mw55ehtg-8d11df1a`, com hash/cópia do script, JSON, capturas, log e traces. Extração dos logs antigos não encontrou relatório final verificável; não reutilizar comandos antigos como prova.
- Resultado final: E2E **11 PASS / 7 FAIL**, incluindo os oito anteriores aprovados. Falhas reproduzidas do produto e divergência de contrato, sem corrigir telas/regras. Cobertura: 116 respostas API, 39 superfícies, novo salão até comanda/repasse, reserva pública habilitada, isolamento e SQL. Concorrência/repetição, corpo alterado com mesma chave, entradas inválidas e sessões passaram nos limites registrados.
- Gates: arquitetura 21 PASS; Vitest 1.101 PASS / 81 SKIP de integração; tipos, lint e build PASS; Python 5 PASS. Relatórios gerados do Playwright excluídos do lint, sem desativar regras. Uma tentativa de build excedeu 600 s antes do navegador; repetição completa passou no build e reproduziu os achados. Não repetir gates pesados sem nova mudança/risco.
- Cuidados do script: parâmetros de data reais; resumo público exige Bearer da reserva; cliente da profissional pode dar 404 conforme vínculo; inativada pode ter leitura 404; screenshots de dialog usam viewport para não fechar o modal por resize. Esses ajustes do teste não são defeitos do produto.
- Bloqueio de contrato: recepção recebe preços e prévia com total, mas BR-AUT-007 e DTO C divergem. Pergunta apresentada, sem resposta explícita: nenhum valor ou totais necessários à cobrança? Outro ponto: definir habilitação de serviços no onboarding sem atribuir tudo a toda profissional.
- Limites: não cobre integralmente 93 estados/modais, todas as combinações monetárias/calendário, SSE prolongado, troca de senha no mesmo segundo, fotos/WhatsApp reais, produção ou aceite das usuárias. O relatório é entrega concluída; produto ainda tem bloqueios.
- Git: branch `codex/auditoria-mvp-20261106`, base produto `d2eff81`. Preservado `CLAUDE.md` não rastreado; `next-env.d.ts` gerado restaurado. Sem merge/push/deploy.
- Próxima ação: apresentar o relatório e definir `AUD-FOLLOWUP` na [fila](WORK-QUEUE.json), com contrato e aceites antes de corrigir. Não mascarar detectores vermelhos nem tratar resposta de esclarecimento como autorização para alterar outros fluxos.

[Handoff #059](../archive/execution-2026-11-05/HANDOFF-059.md) · [Handoffs #001–058](../archive/execution-2026-11-05/HANDOFF-001-058.md).
