---
title: Fechou - Current State
type: reference
status: current
knowledge_kind: fact
project: Fechou
area: cross-cutting
created: 2026-07-21
updated: 2026-10-19
source_of_truth: codebase
tags: [fechou, current-state, factual, audit]
---

# Current State

> **Objetivo deste documento:** Registrar o **snapshot factual verificado diretamente no código-fonte (`app/`) em 2026-10-19**, separando com rigor o que já está implementado e funcionando do que foi aprovado como arquitetura alvo ([`DEC-024`](Decisions.md#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio)) mas ainda aguarda refatoração ou correção.

---

## 1. Produto e Superfícies Implementadas

- **Stack:** Next.js `16.1.1` (App Router), React `19.0.0`, TypeScript `5`, Prisma `6.11.1`, Tailwind CSS `v4` (`@tailwindcss/postcss`), Vitest `4.1.9`, na versão `0.2.0` do pacote.
- **Superfície da Gestora (`gestor`):**
  - Home operacional (`/`), Agenda (`/agenda`), Financeiro (`/financeiro`), Clientes (`/clientes`), Cadastros (`/cadastros`), Configurações (`/configuracoes`), Onboarding (`/onboarding`) e `ConfigDrawer` na navegação inferior.
- **Portal Profissional (`profissional` — `DEC-019` + `DEC-021`):**
  - Implementado em `/profissional` (home, agendamentos, serviços executados e perfil), com leitura isolada por `salonId` + `profissionalId` e ações de **fechar comanda própria**, **cancelar agendamento próprio** e **bloquear horário na própria agenda**.
- **Onboarding por Convite (`DEC-023`):**
  - Página `/aceitar-convite` e rotas `GET/POST /api/auth/aceitar-convite` e `POST /api/profissionais/convite` implementadas (embora a tela `/cadastros` ainda chame o fluxo legado `criar-acesso` com senha definida pela gestora).
- **Agendamento Público (`DEC-009` + `DEC-022`):**
  - Implementado em `/[slug]/agendar`, suportando Link Master do salão e pré-seleção de profissional via query string (`?profissional=[id]`).

---

## 2. Organização do Código Atual vs. `DEC-024`

- **Estado atual de pastas (`src/`):**
  - O código ainda opera na estrutura pré-`DEC-024`: `src/domain/comissao/ComissionEngine.ts` contém o motor puro de comissão, `src/lib/` concentra 11 arquivos mistos (infraestrutura, autenticação, tempo civil, disponibilidade e o arquivo morto `calcFatias.ts`), e **39 Route Handlers** em `src/app/api/**` executam queries e transações Prisma diretamente.
- **Decisão aprovada em 2026-10-19 (`DEC-024`):**
  - Foi aprovada a reorganização para **Monolito Modular com Camadas Clean/Hexagonal por Subdomínio** (`src/modules/{identidade,catalogo,clientes,agenda,financeiro}` com `domain/`, `application/` e `infrastructure/` + `src/shared/`). A migração física das pastas é o próximo passo técnico documentado em [`TAREFAS.md`](TAREFAS.md).
- **Estado do Frontend:**
  - Todas as 14 páginas `page.tsx` são Client Components (`'use client'`) que consomem `/api/*` via `useEffect` + `fetch`.
  - Bibliotecas presentes no `package.json` como `zustand`, `@tanstack/react-query`, `next-auth`, `next-intl` e `@mdxeditor/editor` possuem **zero imports** no código-fonte.
  - O projeto já usa Tailwind v4 em `src/app/globals.css`, mas mantém um `tailwind.config.ts` legado de v3 na raiz.

---

## 3. Persistência, Segurança e Infraestrutura

- **Schema e Dinheiro:** 15 modelos no PostgreSQL ([`prisma/schema.prisma`](../prisma/schema.prisma)) com 5 migrations versionadas (incluindo dinheiro em centavos, duração de agendamentos, observações e constraints SQL não-negativas).
- **Adaptador Monetário ([`src/lib/db.ts`](../src/lib/db.ts)):** Converte automaticamente reais/percentuais na aplicação para centavos/basis points no banco.
- **Autenticação e Fronteira (`src/middleware.ts` + `src/lib/authz.ts`):** Cookie JWT HS256 HTTP-only (`fechou-session`), allowlist fechada por método/caminho/papel e substituição de headers internos (`x-salon-id`, `x-user-id`, `x-user-role`, `x-profissional-id`).
- **CI e Integração:** Pipeline em [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) configurado com job de qualidade (`lint`, `tsc`, `vitest`, `build`) e job `integration` com serviço PostgreSQL 16 real e `tests/integration/postgres-persistence.test.ts`.

---

## 4. Riscos, Bugs e Divergências Verificadas na Auditoria (2026-10-19)

### 4.1. Segurança e Multi-Tenancy
1. **IDOR Cross-Tenant em `POST /api/servicos/upsell`:** Ao vincular um `adicionalId` existente, o handler valida `salonId` no `servicoId`, mas não verifica se `adicionalId` pertence ao mesmo `salonId` nem se está `ativo: true`.
2. **Token de Convite Aceito como Sessão:** `POST /api/profissionais/convite` gera um JWT com `role: 'profissional'` usando a mesma assinatura de sessão; se enviado no cookie `fechou-session`, o middleware o aceita como sessão autenticada.
3. **Verificação de `ativo: true` incompleta:** Login profissional, aceite de convite e vínculo de réguas/upsells não validam `ativo: true` em todas as entidades.

### 4.2. Concorrência e Transações (`Serializable`)
1. **Omissão de `IsolationLevel.Serializable`:** `POST /api/atendimentos/fechar` e `POST /api/saldos/pagar` usam `withSerializableRetry`, mas não passam `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` para `db.$transaction`, executando em `ReadCommitted`.
2. **Mutações de Agenda sem Transação:** `PUT /api/agenda/reagendar`, `POST /api/agenda/bloqueio` e `POST /api/profissional/bloqueio` verificam sobreposição de horário e gravam fora de transação.

### 4.3. Domínio e Consistência Funcional
1. **Código Morto Financeiro:** `src/lib/calcFatias.ts` (com taxas de maquininha fixas) não é importado por nenhuma rota ou página; o fechamento real usa `ComissionEngine.ts` (sem taxa de maquininha).
2. **Link Pessoal de Agendamento (`DEC-022`):** O botão de cópia em `/profissional` copia `/${slug}?profissional=${id}` em vez da rota pública real `/${slug}/agendar?profissional=${id}`.
3. **Cliente Fantasma em Bloqueios:** Os bloqueios de horário criam um cliente `"Bloqueio de Horario"` (`ativo: true`) que aparece na listagem de clientes da gestora, e não há endpoint para remover/desbloquear um horário bloqueado.
4. **Horário Civil UTC vs. Fuso Local:** `/api/historico`, `/api/resumo` e `/api/clientes/[id]/historico` usam fuso local do processo em vez dos utilitários UTC de `src/lib/agenda-time.ts`.
5. **UI Duplicada e Página `/dashboard` Quebrada:** `/dashboard` falha em runtime por esperar campos antigos de `/api/resumo`; `ConfigDrawer` e `/cadastros` duplicam formulários com regras divergentes.
