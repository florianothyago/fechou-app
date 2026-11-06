---
lifecycle: historical
knowledge_kind: fact
updated: 2026-11-05
---

> Histórico anterior à consolidação; não é roteamento vigente.

---
tags: [fechou, docs, index, router, architecture, agentic]
created: 2026-07-21
updated: 2026-10-20
status: vigente
---

# INDEX.md — Roteador Mestre da Documentação (Fechou)

## Retomada vigente — 2026-11-05

Comece por [STATE](../../execution/STATE.md), pelo último [HANDOFF](../../execution/HANDOFF.md) e pelo [diagnóstico de limpeza e retomada](REPOSITORY-CLEANUP-2026-11-05.md). A base v3 inclui as telas operacionais do MVP; a auditoria de jornadas continua pendente. Os números 23 specs / 61 pacotes e as próximas ações das seções datadas abaixo são históricos e não definem a próxima tarefa. `WORK-PACKAGES.md` registra as waves estruturais já entregues. As decisões de 2026-11-03 em [DECISIONS](../../specs/mvp-v3/DECISIONS.md) prevalecem sobre as tabelas anteriores do mesmo arquivo.

As seções seguintes preservam o roteiro histórico; confira sua data antes de usar estados ou comandos de retomada.

> **Objetivo deste documento:** Servir como mapa central e roteador de contexto mínimo para agentes de IA e desenvolvedores, conectando o **PRD**, as **ADRs (`DEC-001..025`)**, as **Specs Executáveis dos 6 Subdomínios (`docs/modules/*`)**, a **Camada de Estado Operacional e Handoff (`docs/execution/*`)** e o **Vault Brain**.

---

## Banco local de integração

[Local-Database.md](../../Local-Database.md): PostgreSQL de integração em 127.0.0.1:55434 e E2E em 127.0.0.1:55435, comandos com validação de destino e limites da evidência.

## Finalização do MVP — planejamento e retomada 2026-10-27

[Plano executável](mvp-finalization/README.md) e [resumo por spec](mvp-finalization/STATUS.md): 23 specs, 61 tarefas/pacotes, contratos e ownership para executores menores/paralelos. Apenas UI-00.A implementada localmente nesta nova rodada; demais tarefas ainda pendentes. O cursor de STATE distingue a base publicada do trabalho local.

## Trabalho atual — 2026-10-26

[Acabamento dos contratos e fronteiras](ARCHITECTURE-COMPLETION-2026-10-26.md): implementação na branch `codex/architecture-completion-20261026`, com integração/push autorizados posteriormente; gates e limites. [Revisão das pastas](STRUCTURE-REVIEW-2026-10-26.md). Consulte o cursor atual de STATE antes do histórico de consolidação abaixo.

## Versão de trabalho consolidada — 2026-10-20

O [cursor atual](STATE-through-2026-11-05.md#0-cursor-da-consolidação--2026-10-20) distingue waves entregues, harness parcial e melhorias pendentes. A última autorização inclui commit e merge local na `main`, sem push/deploy. Após o merge, use `Fechou/app` como checkout principal e confirme Git antes de editar. A definição de resultado esperado com o Thyago é o próximo passo; não tratar merge como aceite final do produto.

## Histórico da consolidação de 2026-10-19

Comece por [STATE.md](../../execution/STATE.md) e [HANDOFF.md](../../execution/HANDOFF.md). A base `ab3fd16` contém REM-001E e WP-002..006 entregues na branch isolada; a [auditoria anterior](AUDIT-2026-10-19.md) preserva o histórico pré-wave. O [plano pós-auditoria](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md) define 12 specs; a fatia inicial de IMP-10/11 e suas evidências estão em [IMP-10-11-EXECUCAO-2026-10-20.md](IMP-10-11-EXECUCAO-2026-10-20.md). As demais correções têm decisões pendentes e não foram autorizadas automaticamente. A documentação está no mesmo Git que o código. REM-001D, remoto e publicação continuam fora deste escopo.

- [Política de versionamento e privacidade](../../Repository-Privacy.md).
- [Regras de negócio](../../product/Business-Rules.md).
- [Referências de produto importadas](../../product/reference/README.md): histórico preservado, não nova aprovação.

## 1. Protocolo Rápido de Leitura por Tarefa (Para Agentes de IA)

Para economizar janela de contexto e evitar alucinações, carregue **apenas** os arquivos exigidos pelo seu objetivo:

| O que você vai fazer? | Arquivos Obrigatórios para Ler (Ordem Exata) |
| :--- | :--- |
| **Iniciar ou retomar qualquer tarefa de código (Boot)** | 1. [`AGENTS.md`](../../../AGENTS.md)<br>2. [`execution/STATE.md`](../../execution/STATE.md)<br>3. [`execution/HANDOFF.md`](../../execution/HANDOFF.md)<br>4. [`execution/WORK-PACKAGES.md`](WORK-PACKAGES.md) |
| **Implementar ou refatorar um Subdomínio (`DEC-024`)** | 1. `docs/modules/<subdominio>.md` (ex.: [`financeiro.md`](../../modules/financeiro.md))<br>2. [`Technical-Guidelines.md`](../../Technical-Guidelines.md)<br>3. [`Testing.md`](../../Testing.md) |
| **Validar Regras de Produto, Jornadas e Casos de Borda** | 1. [`product/PRD.md`](../../product/PRD.md)<br>2. [`Fechou - Business-Rules.md`](../../product/Business-Rules.md) (no Vault) |
| **Consultar ou registrar uma Decisão Arquitetural (ADR)** | 1. [`adr/README.md`](../../adr/README.md)<br>2. ADR específica em `docs/adr/DEC-*.md` |

---

## 2. Mapa Completo da Documentação Técnica (`docs/`)

### 2.1. Camada de Produto e Requisitos (`docs/product/`)
- [`product/PRD.md`](../../product/PRD.md) — **Product Requirements Document:** Os 3 pilares do produto, personas, jornadas ponta a ponta, matriz de Requisitos Funcionais (`RF-*`), Requisitos Não-Funcionais (`RNF-*`), casos de borda (`EC-*`) e *Non-Goals*.

### 2.2. Camada de Estado Operacional, Handoff e Waves (`docs/execution/`)

- [Plano pós-auditoria e 12 specs](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md): escopo, decisões, dependências, aceites e ordem de implementação.
- [Spec de horários civis e E2E](SPEC-CIVIL-TIME-E2E.md): proposta pós-wave, defeito temporal, ambiente local e matriz de jornadas de navegador pendentes.
- [`execution/STATE.md`](../../execution/STATE.md) — **Painel de Estado Operacional em Tempo Real:** Cursor da onda ativa, status dos 6 módulos e matriz de migração das rotas.
- [`execution/HANDOFF.md`](../../execution/HANDOFF.md) — **Protocolo e Registro de Handoff Multi-Agente/Multi-Modelo:** O que o último agente fez, armadilhas descobertas e prompt exato para o próximo agente.
- [`execution/WORK-PACKAGES.md`](WORK-PACKAGES.md) — **Pacotes de Trabalho Atômicos (`WP-001` a `WP-006`):** Contrato fechado de *Read Context*, *Write Scope* e *Definition of Done*.
- [`TAREFAS.md`](../../TAREFAS.md) — Resumo executivo das seis waves (aponta para `execution/WORK-PACKAGES.md`).
- [`RAW-CONTEXT.md`](../../RAW-CONTEXT.md) — Histórico de decisões resolvidas na `DEC-025` e itens de infraestrutura futura (fuso IANA por salão).

### 2.3. Specs Executáveis dos 6 Subdomínios + Shared (`docs/modules/`)
- [`modules/shared.md`](../../modules/shared.md) — Fundação técnica (`db`, `withSerializableTx`, `civil-time`, `errors`, `http`).
- [`modules/identidade.md`](../../modules/identidade.md) — Autenticação, Sessão, Convites (`purpose: 'invite'`), Salão e Horários (11 rotas).
- [`modules/catalogo.md`](../../modules/catalogo.md) — Profissionais, Serviços, Adicionais/Upsells e Réguas de 3 Vias (6 rotas).
- [`modules/clientes.md`](../../modules/clientes.md) — CRM 360 e Motor de Retenção Inteligente (`RetentionPolicy`: média histórica ou 60 dias).
- [`modules/agenda.md`](../../modules/agenda.md) — `DisponibilidadeEngine`, Reservas, Reagendamento, Bloqueios e Eventos (15 rotas).
- [`modules/financeiro.md`](../../modules/financeiro.md) — `ComissionEngine` (valor bruto), Gorjeta 100%, Fechamento, Saldos, Ledger e Visão Dia/Mês (8 rotas).
- [`modules/comunicacao.md`](../../modules/comunicacao.md) — 4 Hooks da Agenda, Reativação, Campanhas, Trava Anti-Spam 15d, Outbox e Webhook + `wa.me`.

### 2.4. ADRs Padronizadas para Agentes (`docs/adr/` e `Decisions.md`)
- [`adr/README.md`](../../adr/README.md) — Índice MADR e critérios de verificação automatizada.
- [`adr/DEC-001-a-020-Fundacao.md`](../../adr/DEC-001-a-020-Fundacao.md) — Decisões fundacionais (`Multi-Tenant`, `Serializable`, `Soft-Delete`, `UTC Wall-Clock`, `Edge JWT`).
- [`adr/DEC-021-Autonomia-Portal-Profissional.md`](../../adr/DEC-021-Autonomia-Portal-Profissional.md) — Autonomia operacional/financeira escopada no portal `/profissional`.
- [`adr/DEC-022-Agendamento-Publico-Link-Master-Pessoal.md`](../../adr/DEC-022-Agendamento-Publico-Link-Master-Pessoal.md) — Agendamento público Link Master vs. Link Pessoal.
- [`adr/DEC-023-Onboarding-Convite-Profissional.md`](../../adr/DEC-023-Onboarding-Convite-Profissional.md) — Convite temporário com token isolado (`purpose: 'invite'`).
- [`adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md`](../../adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md) — Arquitetura de Monolito Modular e Fitness Functions `ARCH-001..006`.
- [`adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md`](../../adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md) — CRM Ativo, 6º módulo `comunicacao`, comissão bruta e gorjeta 100%.
- [`Decisions.md`](../../Decisions.md) — Registro consolidado de `DEC-001` a `DEC-025`.

### 2.5. Arquitetura Global, Padrões, APIs e Testes (`docs/`)
- [`Architecture.md`](../../Architecture.md) — Visão C4, topologia dos 6 subdomínios (`As-Is` vs `To-Be`) e dívidas técnicas mapeadas.
- [`Technical-Guidelines.md`](../../Technical-Guidelines.md) — Padrões de código por camada, transações `Serializable` e convenções de UI.
- [`API.md`](../../API.md) — Matriz RBAC e catálogo das rotas HTTP existentes e planejadas.
- [`Testing.md`](../../Testing.md) — Pirâmide de 4 camadas + Especificação dos Testes Automatizados de Arquitetura (`ARCH-001..006`).
- [`Current-State.md`](../../Current-State.md) — Fotografia factual auditada do código em 2026-10-19.
- [`Glossary.md`](../../Glossary.md) — Linguagem ubíqua de domínio e arquitetura.
- [`Documentation-Model.md`](../../Documentation-Model.md) — Governança documental e regras anti-deriva.
