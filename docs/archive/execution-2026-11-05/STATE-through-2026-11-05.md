---
title: Fechou - Estado operacional de retomada
updated: 2026-11-05
status: current
knowledge_kind: fact
project: Fechou
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Estado operacional de retomada

> **Objetivo:** Dar ao próximo agente um ponto de partida recuperável de um checkout Git, com trabalho entregue, pendências e limites da validação.

## 0. Cursor atual — limpeza da base e retomada — 2026-11-05

- **Branch:** `codex/repository-cleanup-20261105`, criada de `codex/v3-stream` em `b2d3071`. `main` local continua em `3d9d29f`; `origin/main`, conferida por fetch, em `0a972fc`. Sem merge/push nesta sessão.
- **Diagnóstico e ordem de retomada:** [REPOSITORY-CLEANUP-2026-11-05.md](REPOSITORY-CLEANUP-2026-11-05.md). Os cursores abaixo e as filas de outubro preservam histórico; não despachar M1 ou waves antigas novamente.
- **Limpeza:** quatro resíduos arquivados com conteúdo idêntico; erros/avisos de lint corrigidos; expectativa de convite e data civil de teste atualizadas. Docker iniciado e banco 55434 conferido, com 37 migrations alinhadas. Servidor principal respondeu `health: ok`, `database: ok`.
- **Worktrees:** as 15 antigas dentro de Fechou foram removidas com autorização de Thyago em 2026-11-05; backups privados reconferidos, branches/commits preservados e servidor antigo 3001 encerrado. Restam `app` e o checkout externo do Orca.
- **Validação:** consultar resultados consolidados no diagnóstico e HANDOFF #058; não usar tentativas com timeout como aprovação.
- **Próxima ação:** auditoria do HANDOFF #056 antes de novas features; reconciliar filas antigas com as entregas v3. Fotos/WhatsApp/piloto seguem pendentes.

## 0. Cursor anterior — decisões aplicadas, auditoria por script a construir — 2026-11-04

- **Branch de trabalho:** `codex/v3-stream`, à frente da `main` (`3d9d29f`), sem push. Testes focais, tipos e arquitetura PASS; suíte completa, build e E2E pendentes.
- **Falta:** script de auditoria e lista de modificações; correções; conta da 360dialog e fluxos no n8n; Supabase Storage das fotos; 3 respostas de Thyago do HANDOFF `#055`.
- **Próxima ação:** HANDOFF `#056`.

## 0. Cursor anterior — telas do MVP completas, gates verdes — 2026-11-03 (manhã)

- **Branch de integração:** `codex/v3-stream` em `1907984`; tsc 0, arquitetura 21/21, vitest 1.080, integração 84/84, build ok, E2E 8/8.
- **`main` = `codex/v3-stream`** (fast-forward local em 2026-11-03, sem push).
- **Falta:** teste do Thyago nas telas, decisões (desvios e 4 perguntas), fase C (acabamento com Opus), Supabase Storage das fotos, Mensagens/automação depois do MVP.
- **Próxima ação:** HANDOFF `#055`.

## 0. Cursor anterior — fase B das telas com 3 Gemini, captura obrigatória — 2026-11-03

- **Branch de integração:** `codex/v3-stream` em `175062c`; tsc 0, arquitetura 21/21; suíte completa verde no último QA do Codex.
- **Ambiente local:** Docker + Postgres `127.0.0.1:55434`, seed demo, `.env.development.local` (nunca Supabase).
- **Próxima ação:** HANDOFF `#054`.

## 0. Cursor anterior — implementação v3 em 4 trilhos (M1 fechado, M2 quase, M3–M5 em curso) — 2026-10-30

**Branch contínua:** `codex/v3-stream` (HEAD `2843668`; Codex A `07d3d14`+`38f7c3e` e Codex B `eebc2f8`+`a2524c2` integrados em 2026-10-30 com tsc, arquitetura 21 e 42 focais PASS; 11 de PostgreSQL pulados, banco 55435 desligado), sem merge na `main` e sem push. Regra do Thyago: testes focais por tarefa; suíte completa, PostgreSQL, E2E, build, capturas e docs só ao unir marcos para a `main` (memória `testes-so-no-merge-para-main`). Última suíte completa com PostgreSQL local 55435: **777 PASS** (fim do M1, antes do M2).

- **Integrado na stream:** M1 inteiro (deps React 19.3/Recharts 3/TanStack 5.105/@date-fns/tz, `middleware`→`proxy`, fuso por salão, `Usuario.papel` + recepcionista com allowlist progressiva, configurações por seção + histórico, canal SSE `/api/eventos`, tokens v3, kit `src/components/v3`, dados ao vivo `src/features/shared/{query,live}`, molduras `src/features/shell`); backend M2 (balcão, `/hoje` ampliado, semana, profissional marca/no-show, remarcar com troca); schema M3–M7; UI: Início do computador, celular da gestora, Configurações.
- **Modelo de trabalho desde 2026-10-30 (Thyago):** 1 Codex só backend ([QUEUE-BE](mvp-finalization/packs/QUEUE-BE.md), worktree `worktrees/v3-codex-a`) + 1 Claude Opus 5.5 só telas ([QUEUE-UI](mvp-finalization/packs/QUEUE-UI.md), direto na `codex/v3-stream`, uma sessão por pacote, integra o backend antes de cada tela). Sem orquestrador acompanhando; perguntas em [PERGUNTAS](mvp-finalization/packs/PERGUNTAS.md). Codex B (fecha M5.BE-SCHEMA) e Codex C (fecha M6.UI-ONBOARDING) param e são integrados pela sessão de telas. Integrados até agora: M3.BE-VITRINE `5e51a52`, M4.BE-GANHOS `15861a5`, agenda do balcão/profissional `9a87a23`/`b0dadbf`.
- **Contratos:** `API-CONTRACTS.md` § v3, "DTOs fechados de M3 a M7" e "Ampliação de /hoje". Respostas já dadas: anotação técnica em nome da profissional do atendimento; recibo antigo omite campo não derivável; replay só para quem fechou; escala por profissional (`EscalaProfissional`).
- **Fidelidade pendente (voltar às telas):** regra de repasse em Configurações (espera M5.BE-REPASSE); cores iguais ao lab (cinza, botões, degradê) por decisão de Thyago, mesmo abaixo de AA.
- **Decisões abertas:** D-03, D-05 (provedor WhatsApp), PILOT-SALON, PRICE-TERMS.
- **FID-01 entregue (2026-10-30, `7f6fb70`, HANDOFF `#038`):** Início sem cortes, Configurações com endereço/como chegar/comodidades e Escala, botões AA; Codex A `43aafa2` e Codex B `528c7da` integrados. Desvios aguardando OK no `#038`.
- **M4.UI-PRO-GANHOS entregue (2026-10-30, `3a69e61`, HANDOFF `#042`):** Ganhos, Histórico, Perfil e notificações da profissional; 6 desvios aguardando OK e 3 perguntas em `PERGUNTAS.md`. Codex A integrado até `ce3ff77` (merge `2a94924`, só docs).
- **FID-02 entregue (2026-10-30, `0c5bc97`, HANDOFF `#043`):** Início, Salão e Escala iguais ao lab (confirmação, cuidado com texto, previsto do dia, WhatsApp/Instagram, hora própria, folgas e férias por data). Codex A integrado até `d7219ee`. 4 desvios aguardando OK; 2 perguntas em `PERGUNTAS.md`.
- **M6.UI-ONBOARDING entregue (2026-10-30, `f588ba9`, HANDOFF `#044`):** primeiro acesso da gestora em 5 passos e convite da profissional/recepcionista (senha, expirado) iguais ao lab. Codex A integrado até `aa7ba1c` (merge `df51925`: espera exclusiva, leitura de cadastros, ganhos do lab, caixa, despesas, repasse). 7 desvios aguardando OK; bug do status de onboarding com régua compartilhada em `PERGUNTAS.md`.
- **M6.UI-CADASTROS entregue (2026-10-30, `2f92a4c`, HANDOFF `#045`):** Cadastros no computador — serviços com fotos da vitrine, réguas compartilhadas com soma 100% e equipe com convite, iguais ao lab. Codex A integrado até `b3f2790` (merge `ec3201b`: M6.BE-CLIENTES, CRM-B). 11 desvios aguardando OK; 4 perguntas em `PERGUNTAS.md`.
- **M4.UI-PRO-GANHOS-LAB entregue (2026-10-30, `eab606e`, HANDOFF `#046`):** Ganhos › Mês por semana, Perfil com especialidade, link curto e escala própria; apelido editável em Cadastros › Equipe. 4 desvios aguardando OK.
- **M4.UI-FECHAMENTO entregue (2026-10-30, `2cc5712`, HANDOFF `#047`):** fechar comanda v3 por papel (folha da profissional, painel da gestora/recepcionista) com prévia automática do servidor e resultado em etapas; corrigida a leitura do recibo projetado da profissional. 9 desvios aguardando OK; 3 perguntas em `PERGUNTAS.md`.
- **M3.UI-RESERVA entregue (2026-10-30, `7cf36ab`, HANDOFF `#048`):** reserva pública v3 em `/{slug}/agendar` — vitrine com fotos, folha do serviço, adicionais, com quem, calendário semana ↔ mês com lista de espera no dia lotado, seus dados, confirmada com link, como chegar, perfil com aceite e segunda reserva. 10 desvios aguardando OK; 5 perguntas em `PERGUNTAS.md`.
- **M3.UI-MINHA-RESERVA entregue (2026-10-30, `642175f`, HANDOFF `#049`):** "Sua reserva" pelo link (cancelar com 3 horários, remarcar, aviso de 24 h, link inválido sem dados) e "Marcar de novo" iguais ao lab `cli-11` … `cli-15`. 7 desvios aguardando OK; 3 perguntas em `PERGUNTAS.md`.
- **M5.UI-DIA-CAIXA entregue (2026-10-30, `c630bed`, HANDOFF `#050`):** Financeiro › Dia e "Fechar o caixa" por forma (esperado, informado, diferença, motivo; dia fechado só leitura) e consulta no celular. 8 desvios aguardando OK; 3 perguntas em `PERGUNTAS.md`.
- **M5.UI-REPASSES-DESPESAS entregue (2026-10-30, `7fa7c62`, HANDOFF `#051`):** Financeiro › Repasses (pagar parcial, extrato com estorno confirmado), Despesas (recorrentes e lançamento) e Mês (resultado, barras por dia, planilha). Extrato espera a rota `GET /api/financeiro/movimentos`, que não existe no backend. 11 desvios aguardando OK; 5 perguntas em `PERGUNTAS.md`.
- **FID-03 entregue (2026-10-30, `e4e60f9`, HANDOFF `#052`):** Início da gestora no computador (`desk-01-inicio`, `desk-04-detalhe-atendimento`) e Configurações (`desk-39` a `desk-48`, `gm-07`) com fidelidade visual ao lab de protótipos e capturas validadas. `desk-04` e `desk-44` implementadas e removidas de `NAO-EXISTE.txt`.
- **FID-03/STREAM integrado (2026-10-30, `7fa20a5`, HANDOFF `#053`):** Merge da `codex/v3-stream`, `npx prisma generate`, conformidade com UI-STACK-V3 e specs § v3, fundo vivo global (`.amb`) e barra inferior adotados; 13 telas recapturadas e validadas.
- **Próxima ação:** HANDOFF `#053` — próximo pacote desbloqueado da fila de telas (M6.UI-CLIENTES); itens `-LAB`, M5.UI-VISAO-GERAL e M6.UI-MENSAGENS esperam o backend.

## 0. Cursor anterior — documentação v3 completa (F0–F4), pronta para o marco M1 — 2026-10-29

Branch `docs/ux-v3-specs` (a partir de `codex/refactor-journey-inventory-20261028`). Só documentação; código executável inalterado. Fila: **126 pacotes** (39 concluídos localmente, 10 substituídos pelo v3, 77 abertos em M1–M7 e PILOTO); `node scripts/validate-mvp-plan.mjs` válido.

- **Escopo:** tudo do lab v3 no MVP; PWA depois. Executores: telas Claude Sonnet 5.5 (alto), backend Codex GPT Terra 6.1 (alto), orquestração Opus 5.5 ([DISPATCH § Roteamento v3](mvp-finalization/DISPATCH.md)).
- **Entregue:** F0 inventário e 93 capturas ([INVENTORY-V3](../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)); stack e cartões ([UI-STACK-V3](../../specs/mvp-v3/ui/UI-STACK-V3.md)); ADRs DEC-026..030 **propostas**; PRD § 3.7; extensão v3 dos 6 módulos e shared; API-CONTRACTS § v3; specs BE-01..06, INT-01 (fluxos n8n), UI-00.D, UI-08 e seção v3 em UI-00..07; TRACEABILITY § v3; validador exige marco/executor.
- **Decisões abertas:** D-03 (recuperação de senha), D-05 (provedor WhatsApp x Tech Provider), D-06 (Supabase Storage), D-07 (aprovar DEC-026..030), PILOT-SALON, PRICE-TERMS.
- **Próxima ação:** Thyago aprova as ADRs (ou ajusta) e autoriza o despacho do M1; primeiro lote sem conflito: `M1.DEPS`, `M1.PROXY`, `M1.UI-TOKENS`. UI-05.FINAL (v2, parcial) segue no M4.

## 0. Cursor anterior — lab de UX v3 completo e rodada de decisões — 2026-10-29

Branch `codex/refactor-journey-inventory-20261028`. Entrega só de documentação e protótipo; código executável inalterado (fila segue 39/61; UI-05.FINAL parcial).

- **Lab v3** em `docs/prototypes/ui-exploration-20261028/lab/v3.html`: profissional, gestora no celular, gestora no computador (blocos A comunicação/clientes, B balcão, C dinheiro, D cadastros/configurações, Início como rotina do dia) e cliente. Padrões em `PATTERNS.md` 2.1–2.14.
- **Decisões de 2026-10-29** em Business-Rules 1.4/1.5; D-01, D-02 e D-04 encerradas. **Mudança de prioridade:** e-mail no MVP antecipa o Resend (antes no backlog); Supabase Auth continua adiado.
- **Atualização 2026-10-29 (tarde):** lacunas do lab fechadas, refinamentos por usuário, Configurações e Visão geral do Financeiro (HANDOFF `#033`); regras BR 1.6.
- **Próxima ação:** desenhar integrações (WhatsApp, e-mail, futuras) e chatbot; depois specs por bloco em `docs/modules/` + `WORK-PACKAGES.md`, ordem: fuso por salão → papéis/permissões (incl. recepcionista) → telas.

## 0. Cursor anterior — marco 8 publicado; levantamento de jornadas em revisão — 2026-10-28

Marco 7 publicado na main `1732f78` (PR4); marco 8 publicado em `0a972fc` (PR5, implementação `b3968eb`). Cinco jobs remotos do PR5 aprovados no head `648e0d7`, conforme entrega anterior. Consulta atual confirmou o checkout em `0a972fc` antes da branch documental; arquitetura21 PASS. Resultados584/8 abaixo são da última entrega, não reexecutados para o levantamento.

- **Entregue:** gestora usa GET /api/profissionais já existente (atores ativos no próprio salão) para selecionar fornecedor/assistente/taxa no ClosingFlow compartilhado. Falha de leitura impede novo fechamento e oferece retry; recuperação de comando persistido continua disponível. Profissional não passa a consultar o endpoint administrativo.
- **Prova real:** 8/8 Playwright PASS, com nova matriz R$200 + gorjeta30: recebimento230, salão60, fornecedora40, executora115, assistente15, somas em SQL bruto/centavos, um pagamento/recibo/evento e ausência de inativa/estrangeira nas opções. 584 Vitest PASS/0 SKIP/74 arquivos no PG local verificado, arquitetura21/tipos/build PASS e lint sem erros (um aviso existente).
- **Direção de acesso escolhida em28/10:** Supabase Auth + Resend, ainda sem integração/envio/migração. D-03 permanece parcial quanto a sessões e detalhes de migração. Integração expressamente adiada por Thyago para o backlog: [Supabase/Resend](../../specs/mvp-v3/core/CORE-01-SUPABASE-RESEND-BACKLOG.md), pacote RECOVERY e integrações relacionadas. **Pedido atual:** prototipar alternativas de UI/UX no Claude Code antes de alterar as telas. [Brief isolado](../../prototypes/ui-exploration-20261028/BRIEF.md), agenda diária + fechamento profissional como recorte inicial assumido (pergunta opcional de prioridade enviada). Claude Opus5.5 Medium confirmado no terminal lateral; não editar runtime por esta tarefa.
- **Pedido novo:** levantar resíduos da refatoração, validar fluxos profissional/gestora e pesquisar autenticação pronta antes de acabamento visual. [Inventário e proposta](REFACTOR-AND-JOURNEYS-2026-10-28.md), branch documental `codex/refactor-journey-inventory-20261028`. Não aprova provedor nem redesenho. Achados: views extraídas de identidade/reserva/agenda/profissional/CRM ainda usadas só por testes; limiter de identidade não injetado na fachada ativa; recuperação não integrada com persistência/envio real. Esses achados qualificam a prontidão dos pacotes, sem apagar a fundação já testada. Não houve alteração de runtime nesta análise.
- **Fila:** permanece 39/61. UI-05.FINAL continua parcial: faltam browser de desconto/zero/adicionais herda-próprio-fixo/sublocada/409/concorrência e demais aceites; a matriz base já está comprovada, não repetir esse trabalho. Próxima microfatia: 409 PREVIEW_SUPERADA e desconto/zero no navegador, dentro do mesmo pacote.
- **Agentes/processo:** terminal lateral na mesma aba, conforme pedido de Thyago. Gemini4 Argon Medium confirmado pela tela atingiu cota (erro Individual quota reached); tentativa de leitura abandonada na coordenação, terminal preservado, código executado diretamente pelo coordenador. Não iniciar novos workers Argon enquanto a cota impedir. Configuração Orca do projeto app foi cadastro da pasta existente, não cópia do código.
- **Preservação:** AGENTS.md e CLAUDE.md pessoais fora dos commits. Sem banco remoto, deploy ou envio externo. D-01..04 e decisões do piloto continuam abertas.

## 0. Cursor anterior — marco 7 validado localmente, integração/publicação em curso — 2026-10-28

Branch `codex/mvp-stream-batch7-20261027`, base `main` `60c537e` (CI remoto dessa base success). Marco 7: DEP-A `281a07d`, ENV-A `8a7efe1`, BKP-A `fc52d16`, COM-A `d7ee51a`, UI-05.D DOM `38873ef`, QA-A `3b381aa`, DEP-B `357291a`, CI-A `6e82a7f`. Consultar Git para merge e SHA publicado; não inferir CI remoto do PASS local.

- **Validação desta retomada:** 582 Vitest PASS/0 SKIP em 74 arquivos, PostgreSQL E2E `127.0.0.1:55435/fechou_e2e` conferido; arquitetura 21 PASS, reporter focal 3 PASS, tipos PASS, lint sem erros (um aviso de navegação), build PASS e **7/7 Playwright PASS**. Audit produção: zero achados, mantendo Prisma CLI em dependencies para preservar migração após omit=dev. Instalação isolada real npm10 full/omit=dev e CLI em Node22 PASS; limites em DEPENDENCY-VALIDATION.md.
- **Fila reconciliada:** 39/61 pacotes validados localmente. Preparação de ambiente/oferta e restore local não equivalem a piloto implantado ou aceite comercial. D-01..04, PILOT-SALON, PRICE-TERMS e ambiente real continuam abertos.
- **Correções da revisão:** reporter exige ARCH-007; título canônico alinhado. Browser de recuperação agora alinha fixture ao dia UTC que a agenda padrão realmente usa, preservando teste civil SP do profissional. Duas falhas iniciais e limite temporal registrados em EVIDENCE.md; D-01 não foi decidida.
- **UI-05.FINAL permanece parcial:** matriz DOM com recibos mockados não prova matriz financeira no navegador. Fornecedor/assistente/taxa existem no ClosingFlow, mas os roots ainda não passam assignmentOptions. Próxima execução: integrar opções autorizadas nos roots (UI-I.5) e provar matriz R$230/60/40/115/15 em browser+SQL, depois demais cenários da spec. Sem inventar política de fuso/caixa.
- **Processo econômico mantido:** branch contínua, commit por pacote, testes focais por tarefa e gate completo por marco; cinco registros atualizados no fechamento. Agentes devem abrir em terminal ao lado do coordenador na mesma tela, conforme correção explícita de Thyago. Agentes já iniciados em outro projeto foram liquidados/preservados conforme autoridade do Orca; nenhum duplicado deve retomar a mesma tarefa.
- **Trabalho pessoal preservado fora dos commits:** AGENTS.md modificado e CLAUDE.md não rastreado.

## 0. Cursor anterior — marco 6 concluído localmente e integrado, 2026-10-27

**Branch:** `codex/mvp-stream-batch6-20261027`, base publicada `876922c` (marco 5), integrada à `main` e publicada em `origin/main`. **Próxima ação concreta:** despachar o lote 7 (`DEP-A`, `ENV-A`, `BKP-A`, `QA-A`, `COM-A` e frentes de integração por jornada `API-I`, `UI-01..07.FINAL`, `UI-I` que não dependem de `D-01..D-04`) em branch própria a partir da `main` atualizada.

- **Arquitetura 100% concluída (`ARC-01` `df2d186`, `ARC-02` `7534f02`, `ARC-04` `af48360`, `ARC-05` `99855b1` + `1473c9f`):** orquestração transacional extraída para aplicação nos 6 módulos (`financeiro`, `agenda`, `identidade`, `catalogo`, `clientes`, `comunicacao`), sentinela `ARCH-007` (`validateAdapterResponsibility`) ativa com 21 verificações PASS e matriz de responsabilidade atualizada em `docs/Architecture.md` e `docs/Technical-Guidelines.md`.
- **Extrações iniciais de UI 100% concluídas (`UI-01.A` `18ba241`, `UI-02.A` `4d67cb9`, `UI-04.A` `ba55ee4`, `UI-07.A` `2f2f6c1`):** clients tipados, controllers de leitura/rascunho e views desacopladas em `identity`/`onboarding`/`catalog`, `booking`, `professional` e `crm`, provando `AC-U01.1`, `AC-U02.1`, `AC-U04.1` e `AC-U07.1` (16 testes jsdom PASS).
- **Operação do Worker (`OPS-A` `9867677`):** logs estruturados sanitizados (`formatSanitizedWorkerLog`), correlação `wrk-*`, diagnóstico/métricas de backlog (`classifyCommunicationBacklog`/`diagnoseBacklog`), flags `--check` e `--once` em `scripts/communication-worker.ts` e runbook em `docs/specs/mvp-v3/operations/WORKER-RUNBOOK.md`.
- **Gates validados:** 581 testes PASS/0 SKIP em 74 arquivos, incluindo 79 PostgreSQL; arquitetura 21 PASS, TypeScript, lint, `worker:communication:check` e `check:plan` PASS.
- Fila: 61 pacotes, **32 concluídos/verificados localmente** (`UI-00.A..C`, `CID-A..C`, `TMP-A`, `FIN-A..C`, `FIN-E`, `AG-A`, `AG-B`, `CRM-A`, `ARC-00.A..C`, `ARC-01`, `ARC-02`, `ARC-03.L/I/C`, `ARC-04`, `ARC-05`, `UI-01.A`, `UI-02.A`, `UI-03.A`, `UI-04.A`, `UI-05.A`, `UI-06.A`, `UI-07.A`, `OPS-A`).

## 0. Cursor anterior — marco 5 concluído localmente e integrado, 2026-10-27

**Branch:** `codex/mvp-stream-20261027`, base publicada `062a9e5` (lote 4), integrada à `main` e publicada em `origin/main`. **Próxima ação concreta:** despachar o lote 6 (`ARC-01`, `ARC-02`, `ARC-04` e extrações de UI `UI-01.A`, `UI-02.A`, `UI-04.A`, `UI-07.A`) em branch própria a partir da `main` atualizada.

- **CORE-04 (`AG-A` `48cbd87`, `AG-B` `df6ba45`, `CRM-A` `1135a12`):** `publicBookingSummary` por grant público verificável (`tests/booking-summary.test.ts` 7 PASS), validação transacional de ator ativo na agenda (`tests/integration/agenda.test.ts` 35 PASS) e revalidação de mensagem superada no envio (`H-02`, `EVENTO_SUPERADO` em `tests/integration/comunicacao.test.ts` 12 PASS).
- **CORE-03 (`FIN-E` `e6c36c4`) & CORE-01 (`CID-C` `ddea53e`):** extrato financeiro paginado por cursor e elegibilidade de estorno (`tests/financial-movements.test.ts` 4 PASS); normalização/auditoria de e-mail, rate limit pseudonimizado em memória com relógio injetado e preparação de token single-use de recuperação (`tests/identity-abuse.test.ts` 41 PASS).
- **ARC-03 (`ARC-03.L` `6afad77`, `ARC-03.I` `1ee9d41`, `ARC-03.C` `4fc6721`):** extração transacional para aplicação nos módulos `clientes`, `identidade` e `catalogo` via `IUnitOfWork` e validação de sessão ativa (`CID-B`).
- **Gates validados:** 558 testes PASS/0 SKIP em 70 arquivos, incluindo 79 PostgreSQL; arquitetura 19 PASS, TypeScript, lint e `check:plan` PASS.
- Fila: 61 pacotes, **23 concluídos/verificados localmente** (`UI-00.A..C`, `CID-A..C`, `TMP-A`, `FIN-A..C`, `FIN-E`, `AG-A`, `AG-B`, `CRM-A`, `ARC-00.A..C`, `ARC-03.L`, `ARC-03.I`, `ARC-03.C`, `UI-03.A`, `UI-05.A`, `UI-06.A`).

## 0. Cursor anterior — lote 4 concluído localmente e integrado, 2026-10-27

**Branch:** `codex/mvp-batch4-20261027`, base publicada `e4ca567` (lote 3), integrada à `main` e publicada em `origin/main` (conferir SHA efetivo no Git e execução remota no GitHub Actions). **Próxima ação concreta:** despachar o lote 5 independente (`CID-C`, `FIN-E`, `AG-A`) ou concluir `UI-05.FINAL` (`UI-05.D`) em branch própria a partir da `main` atualizada.

- **Contrato Transacional (`ARC-00.B` `3467856` + `ARC-00.C`):** `PrismaOperationRunner<Tx>` implementa `IDurableOperation<Tx>` e `IUnitOfWork<Tx>`, delegando `executeOperation` legado sem duplicar algoritmo. Provados `AC-00.1..8` em 7 testes unitários e 14 testes PostgreSQL (`tests/integration/outbox.test.ts`), destravando as extrações `ARC-01..04`.
- **Prévia Financeira (`FIN-B` `18d942e` + `POST /api/atendimentos/previa` + `UI-05.C`):** `previaFechamento` calcula valores e distribuição em transação `Serializable` sem efeitos colaterais e emite `previewVersion` determinístico (SHA-256). `fechar` valida `expectedPreviewVersion` opcional na primeira mutação (`409 PREVIEW_SUPERADA`, zero escrita) e preserva recibo confirmado no replay mesmo se o catálogo mudar depois (`tests/financial-preview.test.ts` 4 PASS + `tests/integration/financial.test.ts` 9 PASS). `ClosingFlow` consome a prévia e recarrega automaticamente em `409` (`src/features/closing/closing-flow.test.ts` 8 PASS).
- **Agenda Gestora (`UI-03.A` `595a534`):** clients tipados com Zod, `createAgendaReadBlock` e `AgendaCalendarView` extraídos em `src/features/agenda/`, distinguindo erro de leitura de estado vazio (`src/features/agenda/agenda-read.test.ts` 5 PASS).
- **Gates validados:** 534 testes PASS/0 SKIP em 65 arquivos, incluindo 67 PostgreSQL; arquitetura 19 PASS, TypeScript, lint, build, `check:plan`, `worker:communication:check` e **7/7 Playwright E2E PASS**.
- Fila: 61 pacotes, **15 concluídos/verificados localmente** (`UI-00.A`, `UI-00.B`, `UI-00.C`, `CID-A`, `CID-B`, `TMP-A`, `FIN-A`, `FIN-B`, `FIN-C`, `ARC-00.A`, `ARC-00.B`, `ARC-00.C`, `UI-03.A`, `UI-05.A`, `UI-06.A`).

## 0. Cursor anterior — lote 3 concluído localmente e integrado, 2026-10-27

**Branch:** `codex/mvp-batch3-20261027`, base publicada `e2373c7`, integrada à `main` e publicada em `origin/main` (conferir SHA efetivo no Git e execução remota no GitHub Actions). **Próxima ação concreta:** despachar o lote 4 independente (`FIN-B`, `UI-03.A`, `ARC-00.B`) em branch própria a partir da `main` atualizada.

- Planejamento corrigido em `4460e40`: autorização e fechamento avançam por jornada, sem aguardar API-I global nem áreas independentes. Escopo permanece em 61 pacotes; microfatias agregadas não foram transformadas em novas funcionalidades.
- Identidade `7a559bb`: política pura/snapshot e fachada de validação atual. Financeiro `6608722`: valida ator na própria transação antes de comando/replay, e nas leituras. Demais módulos ainda precisam de adoção nos pacotes respectivos.
- Fechamento `ae1ed91`: formulário/recibo/controle compartilhado e painel de recuperação integrados nos roots de gestora e profissional; histórico finalizado e outro dia consultados pelo novo GET privado `/api/atendimentos/[id]/fechamento`. Não é FIN-PREVIEW.
- Financeiro `f5b6117`: leitura/controller/view separados; falha conserva dados válidos com aviso, wrapper de página e resumo compatível integrados.
- **Gates validados:** 518 testes PASS/0 SKIP em 63 arquivos, incluindo 65 PostgreSQL; arquitetura 19 PASS, TypeScript, lint, build, `check:plan` e `worker:communication:check` PASS.
- **Navegador (Playwright E2E):** 7/7 PASS no destino PostgreSQL E2E `127.0.0.1:55435/fechou_e2e` (container `82b4c29b7f62`), incluindo `tests/e2e/closing-recovery.spec.ts` (perda de resposta após commit, recuperação fora da agenda do dia para gestora e profissional, verificação SQL de centavos/recibo/Outbox, isolamento de salão, revogação de profissional inativa com 403 e ausência de overflow em 360px/320px). Sem banco remoto ou envio externo.
- Fila: 61 pacotes, 11 concluídos/verificados localmente (`UI-00.A`, `UI-00.B`, `UI-00.C`, `CID-A`, `CID-B`, `TMP-A`, `FIN-A`, `FIN-C`, `ARC-00.A`, `UI-05.A`, `UI-06.A`). `UI-05.FINAL`, `UI-06.FINAL`, `UI-I` e `API-I` continuam parciais. Prévia/versionamento `FIN-B`, matriz completa do fechamento, demais módulos e D-01..04 permanecem pendentes. [Resumo por spec](mvp-finalization/STATUS.md), [fila](mvp-finalization/WORK-QUEUE.json), [evidência](mvp-finalization/EVIDENCE.md).

## 0. Cursor atual — lote 2 e adoção real dos controles, 2026-10-27

Branch `codex/mvp-batch2-20261027`, base publicada `b9db760` (CI5 jobs PASS). TMP-A `6d319a1`, ARC-00.A `99df668` e UI-00.C `2179169` + revisão integrados. [Status por spec](mvp-finalization/STATUS.md), [fila](mvp-finalization/WORK-QUEUE.json).

- Datas/fusos explícitos e contratos JSON/codec entregues; nenhum default/migração de fuso ou novo runner ativado.
- useSession retorna identidade/escopo autenticados, erro/reload e compatibilidade. Saída da conta limpa só comandos do escopo atual, após confirmação HTTP. Preferência de explicação de termos técnicos registrada em AGENTS.md.
- Repasse financeiro usa intenção persistida por aba, chave/payload estáveis, resultado incerto recuperável e recibo confirmado independente de refresh. Clients em `src/features/finance`; demais jornadas ainda pendentes. UI-I e UI-06.A continuam parciais.
- Gates: 478 PASS/0 SKIP (63 PostgreSQL, 57 arquivos), arquitetura19/tsc/lint/build, cinco Playwright PASS. Novo E2E interrompe resposta após commit, recarrega e prova não duplicação por SQL e limpeza de escopo. PG E2E55435 conferido, sem envio externo.
- Fila 61 tarefas, 7 done_local. Próximo lote sem conflito: ARC-00.B, CID-B, UI-06.A; integração/PG/E2E em sequência por ambiente. D-01..04 continuam abertas.
- Commit/merge/push permanecem autorizados; verificar Git/Actions do SHA efetivo para publicação remota. Não repetir tarefas concluídas nem declarar todas as jornadas/arquitetura/MVP concluídas.

## 0. Cursor atual — primeiro lote de specs e CI por regra, 2026-10-27

Thyago autorizou a execução por módulos, com tarefas independentes em paralelo e integração sequencial. Branch `codex/mvp-specs-20261027`, base `ee09ad4`; plano/helper em `e5c7086`. [Estado por spec](mvp-finalization/STATUS.md), [fila](mvp-finalization/WORK-QUEUE.json), [CI e limites](mvp-finalization/CI.md).

- CID-A `e81f0cf`: /me expõe salonId, valida papel/vínculo/atividade contra persistência. Não conclui revogação de todas as operações (CID-B).
- UI-00.B `28e8a59`: transporte JSON com decoder/erros seguros, headers preservados, abort e estados de leitura com descarte de respostas atrasadas. UI-00.A/B ainda precisam de wiring nas jornadas.
- FIN-A `befb128`: semana com sete datas civis, série ISO/zeros e metadados explícitos em BRL, mantendo contrato legado. Não decide fuso/legado.
- Gates: 434 PASS/0 SKIP, 52 arquivos, 63 PostgreSQL; arquitetura19, tsc/lint/build e 4 Playwright PASS. PG16.15 E2E 55435 verificado. Sonda negativa do CI rejeitou import de servidor na feature e apontou path exato; removida após teste.
- CI ampliado: plano/DAG, arquitetura com resumo/artifact/annotations, qualidade, PostgreSQL e E2E em jobs separados. Resultado remoto precisa ser conferido por SHA; não configurar required checks nem inferir produção.
- Fila: 61 tarefas, 4 done_local (UI-00.A/B, CID-A, FIN-A). Próximo lote independente: TMP-A/ARC-00.A/UI-00.C. Outras CORE/ARC/UI/OPS continuam pendentes; decisões abertas afetam só fatias dependentes.
- Três worktrees preservadas, commits dos executores integrados um a um. A autorização anterior de merge/push segue válida; consultar Git/Actions para publicação efetiva desta branch.

## 0. Correção de instalação no CI — 2026-10-27

A integração solicitada foi publicada em `origin/main` no merge `b924660` (implementação `5e281c4`), com árvore limpa e preview local HTTP 200. O primeiro CI remoto falhou na instalação: npm 10.9.9/Node 22 exigiu uma entrada de peer opcional `@swc/helpers@0.5.23` de `next-intl` ausente no lockfile, embora npm 11 local aceitasse o arquivo.

Correção na branch própria `codex/ci-lockfile-20261027`: acrescentar somente a entrada faltante, preservando versões existentes e metadados de plataforma. `npm@10.9.9 ci --dry-run --ignore-scripts` em diretório temporário sem node_modules passou. A correção é integrada e publicada pelo mesmo pedido de commit/merge/push; consultar SHA e nova execução do Actions no GitHub para o resultado remoto final. Nenhum código/regra de produto foi alterado por essa correção.

## 0. Cursor de integração e publicação — 2026-10-26

Thyago autorizou explicitamente **commit, merge na `main` e push**, além de revisar a organização de pastas e disponibilizar visualização. Essa autorização substitui a restrição de não-merge/não-push da entrega imediatamente anterior. Trabalho é commitado primeiro na branch própria e depois integrado; não autoriza novo banco remoto nem mensagem externa.

- Branch de origem: `codex/architecture-completion-20261026`, base `c7b510c`; destino `main` e `origin/main`. Consulte Git para SHAs efetivos de commit/merge e confirmação remota.
- Revisão de pastas: [estrutura conferida](STRUCTURE-REVIEW-2026-10-26.md), README atualizado. Os seis módulos têm as camadas e fachadas exigidas; compatibilidade e worktrees preservadas.
- Verificação pré-integração: arquitetura 17 PASS, suíte completa 375 PASS/0 SKIP (61 PostgreSQL), TypeScript PASS. Build/lint/worker-check e quatro E2E passaram na mesma implementação na etapa anterior.
- Preview local: `http://127.0.0.1:3101/login`, runner E2E com destino 55435 verificado e gateway externo desligado. Conferir processo antes de reutilizar. Push não é evidência de deploy; não havia homepage/deployment registrado no GitHub consultado.
- Pendências arquiteturais/produto registradas abaixo continuam identificadas; a publicação não as transforma em concluídas.

## 0. Cursor atual — acabamento arquitetural 2026-10-26

Pedido atual: retomar planejamento/execução da arquitetura com prioridade de rapidez. Branch `codex/architecture-completion-20261026`, criada no checkout principal limpo a partir de `c7b510c`. [Plano executado e evidências](ARCHITECTURE-COMPLETION-2026-10-26.md).

- Contratos dos seis módulos explícitos, sem `any`, Prisma ou tipos de transporte HTTP nos ports. Catálogo com 20 operações nomeadas; consultas da agenda passam por aplicação/port de leitura; seleção da retenção na aplicação.
- Recibos de agenda/financeiro/comunicação decodificados no adaptador, inclusive replay; atomicidade e semântica monetária preservadas. Coverage inclui módulos/shared.
- Arquitetura 17 PASS; suíte completa 375 PASS/0 SKIP (61 PostgreSQL), TypeScript PASS. Lint/build/worker-check PASS; quatro Playwright E2E PASS.
- Acabamento dos contratos/fronteiras entregue; extração adicional da orquestração transacional e decomposição da apresentação permanecem explicitamente abertas. IMP-01..12 e D-01..D-04 não foram concluídos/decididos por este pedido.
- Sem commit/merge/push/deploy ou banco remoto. O cursor abaixo é histórico e não suspende o acabamento arquitetural autorizado nesta conversa.

## 0. Cursor da consolidação — 2026-10-20

Thyago autorizou **commitar todas as alterações versionáveis e integrar localmente na `main`**, antes de definir o resultado esperado e executar as quatro etapas de conclusão. Esta autorização substitui as proibições históricas de commit/merge abaixo apenas para esta consolidação. Não inclui push, deploy, banco remoto ou envio real. A implementação ampla seguinte depende primeiro da conversa solicitada sobre resultado esperado; D-01..D-04 não foram decididas pelo merge.

- Base das waves: `ab3fd16`. Harness/autenticação: `0d2d214`. Snapshot original de 17 arquivos: commit de preservação `4c73c3f`, branch `codex/rem-001e-contract`. Conteúdo original continua recuperável nesse commit; após a integração o caminho `Fechou/app` passa a conter a versão nova, por autorização atual.
- Checkout principal após o merge: `Fechou/app` na `main`; `Fechou/docs`/`scripts` apontam para esse checkout. Worktrees auxiliares e seus segredos locais permanecem preservados. Confirme branch/SHA/status antes de editar; alterações futuras exigem branch própria.
- Código e specs recentes foram preparados na branch `codex/fechou-time-e2e-spec-20261020`. A integração principal deve reunir seu histórico e o checkpoint original sem substituir o código evoluído por arquivos antigos. Consulte `git log --graph` para o SHA efetivo do merge.

| Frente | Estado factual |
| --- | --- |
| WP-001..006 / REM-001E | Implementação estrutural entregue; critérios históricos registrados; não equivale a Clean Architecture aprofundada sem dívida |
| IMP-10 | Harness exclusivo e quatro E2E entregues; matriz completa e CI E2E ainda pendentes |
| IMP-11 | Acessibilidade localizada na autenticação entregue; demais jornadas/UI profissional pendentes |
| IMP-01..09 e IMP-12 | Specs disponíveis; correções e critérios completos ainda não implementados/aceitos |
| Acabamento arquitetural | Ports tipados, retirada de regras de infraestrutura e separação de UI ainda necessários nas partes afetadas |
| Produto final / release | Resultado esperado ainda será definido com Thyago; sem deploy/Supabase remoto/mensagens reais |

**Validação da consolidação:** arquitetura 13 PASS; suíte completa 362 PASS/0 SKIP, incluindo 61 PostgreSQL; quatro Playwright E2E PASS; TypeScript, lint, build, worker-check e diff-check PASS. Banco E2E 55435 verificado, 11 migrations existentes sem pendência; suíte e navegador executados sequencialmente. Gateway desligado. Essa evidência não conclui as demais jornadas nem comprova produção. Os alertas de dependências registrados em #015 continuam pendentes de estabilização; o merge local não os corrige.

**Próxima ação:** perguntar ao Thyago quem usará o app, quais jornadas precisam estar completas, qual padrão de UI/usabilidade espera e em qual ambiente considera o trabalho finalizado. Converter a resposta em aceite e conduzir quatro frentes: (1) consolidar versão e contexto, (2) fechar confiabilidade e arquitetura, (3) evoluir UI por jornada, (4) concluir validação e preparar integração/publicação quando autorizada. Não iniciar mais uma onda genérica nem tratar todas as specs como aprovadas por esta integração.

> As seções seguintes preservam a cronologia anterior; autorizações, caminhos e status antigos não sobrepõem este cursor. Os 17 hashes originais passam a ser conferidos contra `git show 4c73c3f:<arquivo>`, não contra o checkout principal atualizado.

## 1. Histórico da autorização das waves

Thyago autorizou implementar a REM-001E revisada e, após seu aceite real em PostgreSQL, avançar sequencialmente WP-002..WP-006. Esta autorização substitui as suspensões anteriores desses pacotes, preservadas abaixo como histórico. Não inclui REM-001D, decisões novas de produto, Supabase remoto, deploy, mensagens reais, merge ou push.

Trabalho exclusivo em `codex/fechou-waves-20261019`, worktree `Fechou/worktrees/waves-20261019`. Origem `Fechou/app` não pode ser editada/limpa/trocada. Snapshot de 17 arquivos revisados, incluindo não rastreados, conferido por hashes antes/depois; proveniência em [SNAPSHOT-2026-10-19.json](SNAPSHOT-2026-10-19.json). Nenhum .env, segredo ou dado local copiado.

Runner desta worktree adaptado antes do uso para projeto `fechou-waves-20261019`, porta 55434, banco/usuário `fechou_waves`, volume próprio. Flowt 55432 e outra sessão Fechou 55433 preservados. Validação de configuração, container e identidade SQL continua obrigatória.

## 1.1. Cursor de execução na worktree exclusiva

**Cursor documental pós-auditoria (2026-10-20):** o [plano de implementação](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md) reúne IMP-01..12, cobrindo os nove achados, hipóteses de autorização/comunicação e lacunas de E2E/operação. Specs escritas a pedido do Thyago; nenhuma correção aplicada, nenhum novo AC aceito. D-01 (fusos) e D-02 (conferência de caixa) aguardam resposta; D-03/D-04 afetam somente suas partes dependentes. Trabalho segue na branch documental `codex/fechou-time-e2e-spec-20261020`; não executar automaticamente o plano como extensão da autorização histórica das waves. A spec temporal anterior permanece vinculada, T-01..10/E2E-01..12 preservados.

**Revisão posterior (2026-10-20):** a implementação das waves permanece na base `ab3fd16`. Foi identificado defeito de comparação entre horário civil da agenda e instante real na comunicação; falta suíte E2E de navegador. A [spec de correção e E2E](SPEC-CIVIL-TIME-E2E.md) está em proposta na branch `codex/fechou-time-e2e-spec-20261020`, worktree `Fechou/worktrees/review-time-e2e-20261020`. Ela não implementa a correção nem aprova política de fusos. Resolver essas pendências antes de recomendar merge; os aceites históricos abaixo não comprovam E2E.

### Atualização de execução — IMP-10 e IMP-11 (2026-10-20)

O Thyago autorizou a fundação E2E e componentes de acessibilidade necessários às jornadas de autenticação, em `codex/fechou-time-e2e-spec-20261020`, a partir de `ab3fd16`. [Relatório de execução](IMP-10-11-EXECUCAO-2026-10-20.md). Nenhuma outra wave foi autorizada por esta decisão.

- Harness Playwright Test 1.64.1 + Chromium, build standalone em `127.0.0.1:3101`; PostgreSQL E2E exclusivo em `127.0.0.1:55435`, projeto `fechou-e2e-20261020`, banco `fechou_e2e`, volume `fechou_e2e_20261020_data`, PostgreSQL 16.15, container `82b4c29b7f62`. Guardas confirmam URL, labels, porta, saúde e identidade SQL antes de migrations/fixtures.
- Aplicadas as 11 migrations existentes somente nesse banco após validação. A verificação de migrations indicou nenhuma pendente. 55432/55433/55434 e preview 3100 não foram reutilizados; a instância E2E permanece disponível e não foi removida.
- Primeiros testes: cadastro e login de gestora via UI, logout pela UI e rejeição de credencial; tenant A/B com listas e históricos isolados; profissional do tenant B autenticado pela UI e bloqueado na API de gestor. Teste de viewport 360px, navegação por teclado e axe nos formulários/feedback de autenticação.
- IMP-11 corrigiu associação programática de labels, tabs/teclado, status de sucesso/erro e contraste local na tela de autenticação; identidade visual foi mantida.
- Resultado final: Playwright 4/4 PASS; arquitetura 13 PASS; Vitest sem env de DB/JWT 301 PASS e 61 SKIP (integração não executada nesse gate); TypeScript, lint, build e diff-check PASS. Detalhes de falhas iniciais, resultados e limitações no relatório.
- D-01..D-04 seguem abertas. Nenhum horário, regra de caixa, recuperação real de senha ou política pública dependente delas foi implementada. Próximo pacote sugerido: IMP-02 / E2E-06, que depende da base REM-001E e não de D-01..D-04.
- `npm audit --omit=dev` reportou 10 vulnerabilidades no conjunto de produção, incluindo Next.js 16.3.0 classificado como crítico pelo npm; correção disponível indicada. Nenhuma atualização de runtime foi feita nesta tarefa. Revisar e atualizar Next/dependências antes de qualquer integração/publicação.

**REM-001E e WP-002..WP-006: ACEITAS na branch isolada; WP-001/fundação também conferida.** Critérios e evidências atuais estão em [WORK-PACKAGES.md](WORK-PACKAGES.md), [HANDOFF.md](../../execution/HANDOFF.md) e na seção final deste estado. O baseline/planejamento obsoleto e os impedimentos pré-wave foram preservados e reconciliados em [AUDIT-2026-10-19.md](AUDIT-2026-10-19.md).

Gates finais (2026-10-20): arquitetura 13 PASS; suíte completa 362 PASS, 0 SKIP (42 arquivos); integração PostgreSQL 61 PASS; TypeScript, lint, build de produção, `worker-check` e diff-check PASS. PostgreSQL 16.15 / porta 55434 / container exclusivo `50fb15f8e992`, identidade confirmada pelo runner. JSON foi consultado por SQL em E-13; as colunas monetárias seguem convertidas. Migrations foram aplicadas somente no banco próprio. O smoke browser usou sessão local assinada com IDs sintéticos para confirmar UI; as APIs retornaram vazio/erro esperado, sem disparo. Origem não foi editada.

> As seções 2–10 abaixo preservam os snapshots e handoffs cronológicos anteriores; quando divergirem deste cursor, prevalece esta atualização e os registros pós-wave no fim do documento.

## 2. Revisões e fonte da verdade

- Base anterior: `cab9feb`.
- Fundação e primeiros testes arquiteturais: `5e8ef2f`.
- Remediação que estava sem commit: `a18b0c4` (contratos shared, convite e validadores).
- Integração de código e documentos: `68ff572`; o commit de atualização deste estado vem depois. Consulte `git log -6 --oneline` e `git status --short --branch` ao retomar.
- Destino autorizado da consolidação anterior: `origin/main`. Esta revisão documental usa `codex/rem-001e-contract`, baseada em `47c13ad`; não autoriza nova integração/publicação.
- Código e documentação operacional: raiz deste repositório, com links relativos. O Brain é fonte complementar de contexto e proveniência; não é necessário para retomar os testes ou entender as pendências registradas aqui.

## 3. O que está implementado

- `src/shared/{db,serializable-retry,civil-time,errors,http,events}` e re-exports compatíveis em `src/lib/`.
- `withSerializableTx` força isolamento Serializable e aceita as duas ordens de argumentos; isso ainda não migrou as rotas financeiras legadas.
- Mapper HTTP `{ erro, code }`, aliases de erros, helpers UTC, extração/validação de contexto e `requireSelfOrGestor`.
- Tokens separados de sessão/convite; novos convites usam `purpose: 'invite'`, rejeitado por `verifyToken`. Convites legados só têm compatibilidade no verificador específico de convite.
- Remoção das rotas órfãs `/api` e `/api/debug`.
- Seis regras arquiteturais com seis testes negativos adicionais. Os validadores ainda têm limitações documentadas na auditoria.
- Documentação técnica dentro de `docs/`, regras de negócio e referências de produto importadas com proveniência, exclusões de arquivos privados em `.gitignore`.

## 4. Progresso das waves

| Pacote | Situação factual | Próximo passo |
| --- | --- | --- |
| WP-001 / Fundação | Implementada; reconciliação dos contratos e dos contadores pendente | Ajustes prévios do prompt do Thyago e auditoria |
| WP-002 / Financeiro | Não iniciado; motor legado em `src/domain/comissao` | Iniciar somente após ajustes prévios |
| WP-003 / Agenda | Não iniciado | Seguir dependências do plano após WP-002 |
| WP-004 / Identidade e catálogo | Não iniciado como módulo; proteção de convite antecipada | Preservar correção e concluir demais invariantes na wave |
| WP-005 / Clientes | Não iniciado | Conforme plano |
| WP-006 / Comunicação e UI | Não iniciado; Outbox não implementada | Resolver contrato transacional antes da implementação |

Não existem subdomínios em `src/modules/` nesta revisão. Os alvos das waves continuam em WORK-PACKAGES; essa especificação não comprova implementação.

## 5. Inventário auditado e divergências do plano

- **38** Route Handlers; **36** entradas em `LEGACY_ROUTES_PENDING_MIGRATION` após excluir as duas rotas órfãs.
- **3** entradas em `LEGACY_MISSING_SERIALIZABLE_ALLOWLIST`: `atendimentos/fechar`, `saldos/pagar`, `auth/register`.
- O plano original exige 34 rotas e duas exceções ao concluir WP-001. Essa divergência está aberta; não remover itens da allowlist apenas para atingir a meta.
- Existem rotas citadas nas waves que ainda são propostas ou têm nome diferente no código (`auth/register` versus `auth/registro`, `servicos/upsell` versus `servicos/[id]/adicionais`). Reconciliar antes da próxima wave.
- **16** modelos Prisma, **5** migrations versionadas, **15** páginas e **38** arquivos de teste.

## 6. Verificação local nesta consolidação

| Gate | Resultado | Limite |
| --- | --- | --- |
| `npm run test:arch` | 12 testes PASS | Seis regras e seis casos negativos; não prova todos os desvios possíveis |
| `npx vitest run` | 355 PASS, 3 SKIP; 37 suítes PASS e 1 SKIP | Os três casos PostgreSQL foram pulados |
| `npx tsc --noEmit --incremental false` | PASS | Tipagem local |
| `npm run lint` | PASS | Análise estática local |
| `npm run build` | PASS | Build standalone local; não houve publicação da aplicação |

O primeiro build usou cache de desenvolvimento anterior, que ainda referenciava as rotas removidas. Esse cache foi movido para backup temporário fora do repositório; o novo build passou. O aviso de depreciação `middleware` → `proxy` permanece. Não foi executado codemod.

Não foram executados migrations, bootstrap SQL, integração PostgreSQL, E2E em staging ou deploy. PASS local não equivale a prontidão produtiva (DEC-001/002).

## 7. Pendências que o próximo agente deve preservar

- Limitações dos validadores, tratamento HTTP de data inválida, contadores e correspondência entre rotas/specs: [AUDIT-2026-10-19.md](AUDIT-2026-10-19.md).
- Contratos anteriores completos REM-000/REM-001/REM-001D e relatório original não recuperados; referências REM-001A/B em testes não são contratos nem aceite humano. A proposta revisada REM-001E está disponível, sem implementação.
- DA-01.A foi confirmada pelo Thyago no prompt transcrito em [REM-001E.md](../../specs/transactions/REM-001E.md). A DEC-025 e as specs ainda precisam de reconciliação na futura implementação: persistência local atômica e envio externo após commit.
- Login de profissional inativa, ownership de upsell, concorrência financeira/agenda, gorjeta, link pessoal e demais pendências das waves continuam abertos quando não explicitamente entregues.
- O prompt agora está preservado em [REM-001E.md, seção 8](../../specs/transactions/REM-001E.md#8-prompt-fornecido-pelo-thyago-fonte-literal). Próxima ação: revisão humana do contrato, sem implementar os pacotes suspensos.

## 8. Verificação da revisão documental REM-001E

- Checkout principal e worktree de análise estavam limpos antes das edições. Os 28 arquivos foram commitados em `a18b0c4` e integrados; não estão exclusivamente no worktree de análise.
- Arquitetura: 12 PASS; Vitest: 355 PASS / 3 SKIP (PostgreSQL); TypeScript: PASS. Lint/build acima são evidência da consolidação anterior, não nova execução desta revisão.
- `git diff --check`: PASS. Somente documentação alterada; runtime, schema, migrations e allowlists preservados. Os testes futuros da REM-001E estão especificados, não implementados.


## 9. Revisão posterior do contrato (somente documentação)

- DA-01.A preservada. JSON de eventos/resultados monetários: inteiros em centavos BRL, sem transformação recursiva acidental; testar JSON real no PostgreSQL e preservar conversões de colunas existentes (E-13).
- Recibo obrigatório em todo sucesso, inclusive sem alteração; cenário B→B, B→C, replay da primeira operação preservando C e resultado original (E-14).
- Aceite REM-001E: E-01..07 em seu escopo de fundação, E-08F, E-10, E-11, E-13 e E-14. E-08P/E-09 e integração real de E-07/E-14 permanecem WP-002/WP-003; worker E-12 permanece WP-006.
- Pendente nos produtores públicos: identificar ator e autorizar recuperar recibo, sem sessão inventada nem operationId como credencial.
- Ambiente PostgreSQL descartável em preparação em outra conversa; disponibilidade não confirmada. Validar explicitamente o destino antes de qualquer escrita. SKIP/mocks não provam atomicidade, concorrência ou constraints.
- Branch/HEAD antes da edição: `codex/rem-001e-contract` / `47c13ad`; sete alterações documentais prévias preservadas. Nenhum runtime/schema/migration modificado; sem commit, merge ou push. Resultados da seção 8 são históricos da revisão anterior.

## 10. Preparação do ambiente local e verificação MCP (2026-10-19)

Esta seção atualiza a disponibilidade do ambiente; os resultados e indisponibilidades das seções anteriores são históricos. Implementação de REM-001E/REM-001D/WP-002 continua sem autorização.

- Pedido explícito do Thyago nesta conversa: preparar um container exclusivo para o Fechou e verificar disponibilidade Supabase via MCP. Opção mantida: Supabase como PostgreSQL remoto e autenticação própria; Docker somente para ambiente local.
- Instância criada: `fechou-integration-postgres-1`, PostgreSQL 16.15, `127.0.0.1:55433`, banco/usuário `fechou_test`, schema `public`, volume `fechou-integration_test_data`. Flowt em 55432 permaneceu com o mesmo ID e saudável.
- `compose.yaml` é a definição principal; `docker-compose.postgres.yml` apenas inclui a configuração para compatibilidade. `.env.integration.local` tem segredos locais aleatórios, está ignorado e o `.env` remoto foi preservado.
- `scripts/local-postgres.mjs` confere URLs, labels, porta, saúde, banco, usuário e identificador real do cluster PostgreSQL antes de migrations/testes. URLs remotas herdadas são sobrescritas no comando local. O runner de CI rejeita destino remoto e execução fora do GitHub Actions.
- Aplicadas somente as cinco migrations já versionadas. `db:integration:status`: schema atualizado. `test:integration`: 1 suíte / 3 testes PASS, nenhum SKIP. Isso comprova a base atual, não os critérios futuros da Outbox.
- MCP Supabase: projeto Fechou `ogshitnxqtehxopqzqez`, região `sa-east-1`, status `INACTIVE`; SQL somente leitura terminou em timeout. Não houve reativação, migration ou qualquer alteração remota. O metadata remoto informa PostgreSQL major 17; local/CI usam major 16, portanto isso não prova paridade completa com o ambiente hospedado.
- Comandos e limites: [Local-Database.md](../../Local-Database.md). `db:integration:down` apenas para o container, mantendo dados. Não houve limpeza de volume, commit, merge ou push nesta preparação.


## Aceite WP-002 na worktree exclusiva

- Seis rotas existentes financeiras (incluindo profissional/me) delegam à fachada; três rotas previstas adicionadas (estorno/despesa/fechamento-caixa). Allowlist: 30; exceção transacional restante: auth/register.
- Motor canônico em modules/financeiro/domain, compatibilidade no caminho antigo; calcFatias e testes do motor paralelo removidos conforme plano, casos migrados ao motor ativo.
- EC-WP2-01..07: `tests/integration/financial.test.ts`, 8 testes PostgreSQL reais, incluindo duas variantes de sublocação, parceria/assistente/gorjeta, concorrência de fechamento/repasse, duplo estorno e data civil UTC.
- Gates: suíte completa 332 PASS, zero SKIP; TypeScript/lint PASS; arquitetura 13 PASS e diff-check PASS. Novos produtores financeiros persistem evento/recibo junto ao negócio; E-08P financeiro com rota real testado. Escopo de prova pública aguarda WP-003.


## Aceite WP-003 na worktree exclusiva

- Agenda migrada e 13 imports diretos removidos após delegação real: allowlist 17, auth/register ainda exceção única. Catálogo público e disponibilidade canônicos; aliases de cancelar/reagendar compartilham use case. Link pessoal corrigido com /agendar.
- `tests/integration/agenda.test.ts`: 15 casos reais (inclui parametrizações). E-08P/E-09/E-14 públicos: identidade pública assinada (não sessão), grant de gerenciamento com tenant/reserva/ator, expiração e vínculo persistido publicActorId; revalidação inclusive de recibos de criação e reagendamento. operationId nunca autentica. Cookie de criação HttpOnly; grant distinto de session/invite.
- Testes de mutação de agenda antes baseados em mocks foram migrados para PostgreSQL, mantendo cenários de cliente tenant, data inválida, conflitos de duração, status concorrente e adicionais. Provas de leitura continuam unitárias. Resultado completo: 327 PASS antes do último ajuste de catálogo; integração atual 39 PASS/zero SKIP; arquitetura 13, TypeScript/lint PASS.
- Nenhum envio ou integração externa foi conectado. Revogação usa invalidação do vínculo público; não há nova conta/sessão pública.

- Verificação de migration/reprodução: removidas apenas linhas finais vazias dos SQLs gerados das waves 2/3 antes do aceite de diff-check. Para não editar checksums de migrations já aplicadas, o banco próprio anterior foi preservado como `fechou_waves_before_whitespace`; novo `fechou_waves` criado no mesmo cluster exclusivo e todas as oito migrations reaplicadas. Suíte completa no banco novo: 327 PASS, zero SKIP. Nenhum container/volume alheio alterado.


## Aceite WP-004 na worktree exclusiva

- Identidade/catálogo migrados com domínio, ports e use cases; rotas finas preservam autenticação própria bcrypt/JWT/cookie. Login exige profissional ativa e do mesmo salão. Convites emitidos com purpose invite e 48h conforme DEC-023; aceite concorrente protegido por Serializable e unicidade salonId/profissionalId.
- Upsell valida serviço e adicional ativos no mesmo salão dentro da transação. Réguas validam tolerância 0,01 e persistem basis points; exclusão lógica preservada. Configuração valida expediente inteiro e ordenado.
- `tests/integration/identity-catalog.test.ts`: 8 PASS PostgreSQL; EC-WP4-01..05, registro/cookie/hash, aceite simultâneo, tenant e soft-delete. Suíte completa 335 PASS, nenhum SKIP; TypeScript/lint PASS; arquitetura 13 PASS. Allowlist 2 (clientes); exceções Serializable zero.
- CI recebeu apenas segredo fictício de teste de comprimento suficiente para os novos tokens públicos; nenhum segredo real versionado.


## Aceite WP-005 na worktree exclusiva

- RetentionPolicy implementada com visitas finalizadas, média/clamp 7..180, fallback 60, telefone, futuro ativo, opt-out e cooldown por histórico real ENVIADO. Fila por atraso relativo e histórico em UTC; clientes técnicos de bloqueio excluídos.
- Dependência reconciliada: schema MensagemDisparo/CampanhaComunicacao antecipado somente para permitir a leitura real de cooldown da WP-005; worker/gateway/integrações permanecem WP-006. Retenção usa nomes canônicos do WORK-PACKAGES (cicloRetornoPadraoDias, cooldownPromoDias, reativacaoAuto).
- EC-WP5-01..05: 7 testes puros e três PostgreSQL com tenant/ownership/histórico/opt-out. Suíte completa 345 PASS, zero SKIP; arquitetura 13, TypeScript/lint/diff-check PASS. Allowlists: zero (health continua infra).
- Projeto Vitest postgres executa arquivos sequencialmente para evitar que limpeza de fixtures independentes produza conflitos de SSI fora dos cenários. Concorrência explícita dentro dos testes continua ativa e comprovada.

## Aceite WP-006 e fechamento das waves

- Consumidor usa `OutboxConsumption` com `SKIP LOCKED`, lease, fencing e retries limitados; eventos duráveis permanecem na Outbox. Planejamento da mensagem e marcação do consumo são atômicos; envio ocorre depois do commit.
- Quatro hooks de agenda/financeiro materializam mensagens, além de lembretes idempotentes pela ocorrência fonte. Mensagens antigas/superadas são suprimidas no consumidor com motivo; sem TTL universal.
- `tests/integration/comunicacao.test.ts`: 11 casos PostgreSQL com HTTP local, incluindo campanhas concorrentes, dois workers, queda/recovery, fencing, retry/backoff, timeout incerto e não reversão. `MessagePolicy.test.ts`: 4 casos puros; `ComunicacaoWorker.test.ts` verifica varredura em batches, limite por salão e isolamento de falha.
- CRM `/clientes` oferece fila, campanhas, mensagens, opt-out, links manuais e processamento. O resumo diário/mensal aparece em `/financeiro` e `/dashboard`; smoke browser local verificou abas e páginas. `npm run build` prepara standalone mesmo sem pasta `public/`.
- Os endpoints de processamento são manuais/autenticados para gestor; o worker recorrente está disponível em `npm run worker:communication` com período configurável. Nenhum daemon/cron foi iniciado ou instalado porque a autorização não inclui deploy. `FECHOU_WEBHOOK_DELIVERY_ENABLED` não foi habilitado; nenhum envio real foi feito.
- O servidor local de smoke foi parado. O PostgreSQL descartável próprio continua disponível na porta 55434 para retomada; containers de Flowt/Fechou em 55432/55433 permaneceram intocados. Código, UI e reconciliação documental foram commitados nesta branch isolada, sem merge ou push.
