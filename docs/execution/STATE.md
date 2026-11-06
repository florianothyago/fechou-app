---
title: Estado operacional do MVP
updated: 2026-11-05
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** apresentar a base atual e as pendências reais; este arquivo substitui os cursores históricos para retomada.

## Base

- Checkout principal: `Fechou/app`; branch `codex/repository-cleanup-20261105`. Limpeza de código/documentos em `9f227c3`; remoção das worktrees registrada em `e1eb4af`. A consolidação documental sucede esses commits.
- `codex/v3-stream` em `b2d3071`, `main` local em `3d9d29f`; `origin/main` conferida em `0a972fc` em 2026-11-05. Esses são snapshots: confirmar Git antes de trabalhar. Não houve merge/push/deploy desta limpeza.
- As 15 worktrees antigas foram removidas com autorização. Branches/commits e backups privados foram preservados. Restam `app` e o checkout externo do Orca `amphipod`. `CLAUDE.md` não rastreado em `app` já existia e permanece preservado.
- Ambiente conferido na limpeza: app 3000 e PostgreSQL local 55434 saudáveis; schema alinhado a 37 migrations. Servidor antigo 3001 encerrado. E2E exclusivo em 55435. `.env` remoto não é destino automático; usar os runners com validação de identidade.

## Implementado, sem inferir aceite

Seis módulos e fundação arquitetural; base v3 de sessão, papéis, fuso e eventos; telas operacionais de agenda, reserva, fechamento/ganhos, caixa/repasses/despesas/mês, cadastros/clientes/configurações/onboarding integradas localmente. Ver [contratos por área](../specs/mvp-v3/README.md).

Validação da limpeza anterior: arquitetura 21, Vitest 1.093 PASS/81 SKIP, PostgreSQL 84/84 e navegador 8/8, tipos/lint/build aprovados. Após remover worktrees: arquitetura 21, suíte 1.093 PASS/81 SKIP e tipos aprovados. Datas e limites completos no [diagnóstico arquivado](../archive/execution-2026-11-05/REPOSITORY-CLEANUP-2026-11-05.md). Isso não substitui auditoria completa nem prova staging/produção.

Consolidação documental de 2026-11-05: arquitetura 21 PASS, suíte 1.101 PASS/81 SKIP de integração, tipos e lint PASS. Os oito testes novos validam fila/ciclo de vida; `check:plan` aprovado e nenhum novo link quebrado na comparação com a base anterior. Produto/schema não alterados; PostgreSQL, build e navegador não foram repetidos nesta etapa documental.

## Pendências e decisões

A [fila vigente](WORK-QUEUE.json) é a lista operacional: auditoria, três respostas de fluxo, acabamento selecionado por Thyago, Storage das fotos, conexão WhatsApp/n8n, definição operacional de recuperação da gestora e preparação do piloto.

As [decisões de 2026-11-03](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-03--respostas-de-thyago-na-página-de-desvios) prevalecem sobre tabelas anteriores: gestora redefine senha da equipe; 360dialog escolhido para o piloto; assistente fora do MVP; telas de Mensagens/Campanhas depois do MVP. Escolher fornecedor não comprova conta contratada ou envio real.

Risco conhecido: lista de espera pode prender um horário por 30 minutos sem avisar enquanto o envio externo estiver desligado. Confirmação, lembretes e códigos também dependem da conexão real. Relatar na auditoria; não escolher política alternativa sem decisão.

## Próxima atividade

`AUD-MVP`: usar o [contrato da auditoria](../specs/mvp-v3/ACCEPTANCE-AUDIT.md), reaproveitar achados anteriores por extração em script, provar jornadas/permissões/dinheiro e apresentar falhas antes de corrigir. Sem agentes paralelos. Não disparar pacotes das filas históricas.

Os estados anteriores estão no [snapshot integral](../archive/execution-2026-11-05/STATE-through-2026-11-05.md).
