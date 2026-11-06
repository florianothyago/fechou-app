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

[Auditoria de 2026-11-06](../archive/AUDIT-MVP-2026-11-06.md): rodada original com **11 PASS / 7 FAIL** e 11 achados. Após a decisão da recepção, a rodada final registrou **13 PASS / 5 FAIL** nos 18 testes de navegador. Os oito anteriores, a matriz de permissões e a prévia de cobrança passaram; os cinco cenários vermelhos detectam os nove achados restantes. A mudança de critério não é correção de produto. Foram registradas 116 respostas API (29 rotas × 4 papéis), 39 superfícies desktop/celular, SQL em centavos, fluxo de salão novo até repasse e reserva pública com equipe habilitada.

Passaram os casos testados de concorrência sem duplicação, repetição com mesma chave/corpo, rejeição de mesma chave com corpo alterado, entradas inválidas, isolamento de escrita e redefinição de senha/inativação. A matriz explicita lacunas; isso não cobre todas as combinações de dinheiro/calendário, todos os estados do lab nem operação externa.

Verificações após a decisão: arquitetura **21 PASS**; Vitest **1.101 PASS / 81 SKIP** de integração, executado separadamente com dois workers; tipos, lint, build, `check:plan` e `git diff --check` PASS. A tentativa de Vitest simultânea ao build/lint teve timeouts e foi interrompida antes da repetição isolada. O E2E continua vermelho pelos achados e não deve ser apresentado como aprovado. O auxiliar de login teve **5 PASS** na entrega original; não foi alterado nem repetido nesta atualização. A suíte PostgreSQL separada não foi repetida; o E2E usou PostgreSQL real.

Evidências privadas finais após a decisão: `Fechou/auditoria-20261104/execucao-mw56jw5b-c65dad04`, com JSON por worker, capturas, hash/cópia do script, logs e traces. Rodada original preservada em `execucao-mw55ehtg-8d11df1a`. Houve um timeout de carregamento público em `execucao-mw56bg03-f37dd8c4`, não reproduzido na rodada final; causa não determinada, sem inferir aceite de desempenho. [Conferência manual da API](../reference/API-MANUAL.md).

## Pendências e decisões

[Fila vigente](WORK-QUEUE.json): `AUD-MVP` concluiu a entrega do relatório; `AUD-FOLLOWUP` aguarda apresentação dos achados e definição de correções/cobertura. Permanecem respostas de fluxo, acabamento, Storage, WhatsApp/n8n, recuperação operacional da gestora e preparação do piloto.

Prioridades restantes: prontidão pública sem profissional habilitada, ganhos fixos da profissional e confirmação de fechamento por timer. AUD-01 foi reclassificado e AUD-09 esclarecido pela decisão abaixo; os preços e totais operacionais não são, por si só, vazamento. Também há dados fictícios no detalhe, cancelamento sem ação, busca de cliente desabilitada e desvios de layout.

Decisão de Thyago em 2026-11-06: a recepção vê os valores necessários para cobrar as comandas dos atendimentos do dia (itens, total, desconto/gorjeta); gestão financeira permanece com a gestora. Sem divisão, comissões, lucro, saldos, repasses, despesas, caixa, relatórios ou total gasto da cliente. A profissional mantém seus próprios ganhos. [Decisão e origem literal](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção). BR-AUT-007, PRD, DEC-027, contratos e auditoria alinhados. Habilitação de serviços no onboarding continua precisando de contrato explícito; não presumir que toda profissional faz todo serviço.

As [decisões de 2026-11-03](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-03--respostas-de-thyago-na-página-de-desvios) continuam: gestora redefine senha da equipe; 360dialog para piloto; assistente fora do MVP; Mensagens/Campanhas após MVP. Conta/contratação e envio real não comprovados.

Lista de espera pode prender horário por 30 minutos sem avisar enquanto o envio externo estiver desligado. A auditoria local não validou entrega externa nem escolheu política alternativa.

## Próxima atividade

Tratar os nove achados restantes (AUD-02 a AUD-08, AUD-10 e AUD-11), esclarecer habilitação de serviços e definir o pacote `AUD-FOLLOWUP` no [contrato vigente](../specs/mvp-v3/ACCEPTANCE-AUDIT.md). Corrigir somente após a apresentação exigida, vinculando cada ajuste à falha e ao teste. Não disparar filas históricas; sem agentes paralelos.

[Estado anterior](../archive/execution-2026-11-05/STATE-through-2026-11-05.md) · [Consolidação documental](../archive/execution-2026-11-05/CONSOLIDATION.md).
