---
title: Estado operacional do MVP
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** apresentar a base atual e as pendências reais; o relatório de auditoria preserva as evidências detalhadas.

## Base

- Checkout: `Fechou/app`; branch `codex/auditoria-mvp-20261106`, originada em `d2eff81`. A auditoria não corrigiu código de produto, schema ou migrations. Sem merge/push/deploy.
- Limpeza anterior: código/arquivos em `9f227c3`, remoção autorizada das 15 worktrees em `e1eb4af`, consolidação documental em `d2eff81`. Branches/commits e backups privados preservados; restam `app` e o checkout externo Orca `amphipod`. `CLAUDE.md` não rastreado preexistente preservado.
- `codex/v3-stream` em `b2d3071`, `main` local em `3d9d29f`, `origin/main` conferida em `0a972fc` em 2026-11-05. São snapshots; confirmar Git antes de trabalhar.
- Ambiente local: desenvolvimento em 3000 / PostgreSQL 55434; E2E exclusivo em 3101 / PostgreSQL 55435. O runner verificou identidade do container/banco e 37 migrations alinhadas. Entrega externa desligada; `.env` remoto não é destino automático.

## Implementado e auditado, sem inferir aceite

Seis módulos e base v3 de sessão, papéis, fuso, eventos e telas integradas localmente. [Contratos por área](../specs/mvp-v3/README.md). A implementação ainda tem falhas operacionais reproduzidas: não está aceita para piloto.

[Auditoria de 2026-11-06](../archive/AUDIT-MVP-2026-11-06.md): 18 testes de navegador, **11 PASS / 7 FAIL**. Os oito anteriores passaram; sete cenários novos detectam os 11 achados do relatório, incluindo uma divergência de contrato. Foram registradas 116 respostas API (29 rotas × 4 papéis), 39 superfícies desktop/celular, SQL em centavos, fluxo de salão novo até repasse e reserva pública com equipe habilitada.

Passaram os casos testados de concorrência sem duplicação, repetição com mesma chave/corpo, rejeição de mesma chave com corpo alterado, entradas inválidas, isolamento de escrita e redefinição de senha/inativação. A matriz explicita lacunas; isso não cobre todas as combinações de dinheiro/calendário, todos os estados do lab nem operação externa.

Verificações da entrega: arquitetura **21 PASS**; Vitest **1.101 PASS / 81 SKIP** de integração; tipos, lint e build PASS; auxiliar de login **5 PASS**. O lint passou a ignorar somente os relatórios gerados do Playwright; nenhuma regra foi desativada. O novo E2E está vermelho pelos achados e não deve ser apresentado como aprovado. A suíte PostgreSQL separada não foi repetida nesta rodada; o E2E usou PostgreSQL real.

Evidências privadas finais: `Fechou/auditoria-20261104/execucao-mw55ehtg-8d11df1a`, com JSON por worker, capturas, hash/cópia do script, log e traces. [Conferência manual da API](../reference/API-MANUAL.md).

## Pendências e decisões

[Fila vigente](WORK-QUEUE.json): `AUD-MVP` concluiu a entrega do relatório; `AUD-FOLLOWUP` aguarda apresentação dos achados e definição de correções/cobertura. Permanecem respostas de fluxo, acabamento, Storage, WhatsApp/n8n, recuperação operacional da gestora e preparação do piloto.

Prioridades do relatório: preços financeiros na resposta da recepção (alcance depende da decisão abaixo), prontidão pública sem profissional habilitada, ganhos fixos da profissional e confirmação de fechamento por timer. Também há dados fictícios no detalhe, cancelamento sem ação, busca de cliente desabilitada e desvios de layout.

Conflito pendente: BR-AUT-007 define recepção sem dinheiro; DTO C de M4 permite total/gorjeta na prévia. Thyago precisa esclarecer se a recepção vê nenhum valor ou somente os totais necessários à cobrança. Não foi escolhida nova regra. Habilitação de serviços no onboarding também precisa de contrato explícito; não presumir que toda profissional faz todo serviço.

As [decisões de 2026-11-03](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-03--respostas-de-thyago-na-página-de-desvios) continuam: gestora redefine senha da equipe; 360dialog para piloto; assistente fora do MVP; Mensagens/Campanhas após MVP. Conta/contratação e envio real não comprovados.

Lista de espera pode prender horário por 30 minutos sem avisar enquanto o envio externo estiver desligado. A auditoria local não validou entrega externa nem escolheu política alternativa.

## Próxima atividade

Apresentar AUD-01 a AUD-11 e esclarecer as decisões; definir o pacote `AUD-FOLLOWUP` no [contrato vigente](../specs/mvp-v3/ACCEPTANCE-AUDIT.md). Corrigir somente após a apresentação exigida, vinculando cada ajuste à falha e ao teste. Não disparar filas históricas; sem agentes paralelos.

[Estado anterior](../archive/execution-2026-11-05/STATE-through-2026-11-05.md) · [Consolidação documental](../archive/execution-2026-11-05/CONSOLIDATION.md).
