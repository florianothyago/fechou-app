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

[Fila vigente](WORK-QUEUE.json): `AUD-MVP` concluiu a entrega do relatório. Após o pedido de Thyago em 2026-11-06, as correções/cobertura foram separadas nas [specs COR-01..07](../specs/mvp-v3/corrections/README.md). `AUD-FOLLOWUP` é o aceite conjunto das entregas; não é mais uma tarefa genérica para definir o pacote. Permanecem Storage, WhatsApp/n8n, recuperação operacional da gestora e preparação do piloto em tarefas próprias.

Prioridades restantes: prontidão pública sem profissional habilitada, ganhos fixos da profissional e confirmação de fechamento por timer. AUD-01 foi reclassificado e AUD-09 esclarecido pela decisão abaixo; os preços e totais operacionais não são, por si só, vazamento. Também há dados fictícios no detalhe, cancelamento sem ação, busca de cliente desabilitada e desvios de layout.

Decisão de Thyago em 2026-11-06: a recepção vê os valores necessários para cobrar as comandas dos atendimentos do dia (itens, total, desconto/gorjeta); gestão financeira permanece com a gestora. Sem divisão, comissões, lucro, saldos, repasses, despesas, caixa, relatórios ou total gasto da cliente. A profissional mantém seus próprios ganhos. [Decisão e origem literal](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção). BR-AUT-007, PRD, DEC-027, contratos e auditoria alinhados. Habilitação de serviços no onboarding continua precisando de contrato explícito; não presumir que toda profissional faz todo serviço.

As [decisões de 2026-11-03](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-03--respostas-de-thyago-na-página-de-desvios) continuam: gestora redefine senha da equipe; 360dialog para piloto; assistente fora do MVP; Mensagens/Campanhas após MVP. Conta/contratação e envio real não comprovados.

Lista de espera pode prender horário por 30 minutos sem avisar enquanto o envio externo estiver desligado. A auditoria local não validou entrega externa nem escolheu política alternativa.

## Próxima atividade

A [revisão independente de QA](../quality/QA-COVERAGE-2026-11-06.md), solicitada explicitamente por Thyago após separar as specs, concluiu o diagnóstico de precisão dos testes. Há proteção relevante de transações, concorrência, isolamento e recuperação, mas a suíte verde não demonstra todas as jornadas. As CORs receberam recomendações por ID; complementos de privacidade, histórico pós-inativação, recorrências/CSV e manutenção do conjunto de testes permanecem em `QA-EXTENSIONS`, a definir. Nenhum teste/código de produto foi alterado pelo diagnóstico.

Verificação nova da revisão: arquitetura 21 PASS; suíte comum 1.101 PASS / 81 SKIP; execução separada da pasta de integração 84 PASS / 0 SKIP (81 opt-in e três já coletados na comum, sem soma artificial); tipos PASS. PostgreSQL E2E 55435 validado e 37 migrations alinhadas, sem aplicação/reset/seed. O banco demo 55434 não foi usado. Alguns casos na pasta integration usam fakes; prova de banco é identificada por caso no relatório. E2E/build/lint não repetidos; último navegador continua 13 PASS / 5 FAIL.

A continuação segue esta ordem: backend/contratos (COR-01..05), integração funcional (COR-06) e UI/UX (COR-07, tarefa UI-POLISH). As specs trazem escopo, arquivos, casos e critérios; não equivalem a implementação nem aprovação de decisões abertas.

- COR-01 depende de definir como selecionar habilitações e o alcance da prontidão global. Não presumir toda profissional habilitada em todo serviço.
- COR-02/03/05 estão prontas para detalhar/executar a cobertura dos contratos vigentes no escopo autorizado. Não há novo defeito de cálculo, calendário ou eventos comprovado apenas por criar a spec.
- COR-04 exige caracterizar a revogação no mesmo segundo e fechar mecanismo/políticas sem comprometer novo login. O teste atual aceita o mesmo segundo; a auditoria não exercitou essa borda.
- COR-06 trata AUD-03/04/05/06/10/11; COR-07 trata AUD-07/08 e aguarda respostas de fluxo, seleção de telas e decisão sobre o cartão da gestora. AUD-02 pertence à COR-01.

Verificação da organização documental em 2026-11-06: arquitetura 21 PASS; Vitest 1.101 PASS / 81 SKIP (dois workers); tipos PASS; fila e links válidos. Sem repetição de build/lint/E2E ou integração separada; o resultado E2E acima continua sendo o último observado. Nenhum achado foi encerrado nesta entrega.

Não disparar filas históricas; sem implementação paralela. A autorização de um agente QA valeu para este diagnóstico independente. O [contrato da auditoria entregue](../specs/mvp-v3/ACCEPTANCE-AUDIT.md) fica como referência; a fila e o pacote de correções orientam o próximo trabalho.

[Estado anterior](../archive/execution-2026-11-05/STATE-through-2026-11-05.md) · [Consolidação documental](../archive/execution-2026-11-05/CONSOLIDATION.md).
