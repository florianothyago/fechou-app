---
tags: [fechou, testing, architecture-tests, fitness-functions, vitest, dec-024]
created: 2026-07-21
updated: 2026-10-19
status: vigente
---

# Testing.md — Estratégia de Testes e Fitness Functions Arquiteturais

> **Objetivo deste documento:** Especificar a pirâmide de testes nas 4 camadas da `DEC-024` e as **6 Fitness Functions de Arquitetura (`ARCH-001` a `ARCH-006`)** executadas via `npm run test:arch` para garantir que nenhum agente ou modelo viole os padrões arquiteturais do **Fechou**.

---

## 1. Comandos Oficiais de Verificação (Gates)

| Comando | Escopo | Tempo Esperado | Quando Rodar |
| :--- | :--- | :---: | :--- |
| **`npm run test:arch`** | Executa `src/__tests__/architecture/dec-024-architecture.test.ts` (`ARCH-001` a `ARCH-006`) | $< 1\text{s}$ | Antes e depois de **toda** tarefa agêntica (`Boot` e `Shutdown`). |
| **`npx vitest run`** | Executa as suítes unitárias, rotas e arquitetura; a integração em `tests/integration` usa `describe.skipIf` sem `RUN_POSTGRES_INTEGRATION=1`. | $\sim 3\text{s}$ | Ao concluir qualquer `Work Package`. |
| **`npm run test:integration`** | Executa `tests/integration/postgres-persistence.test.ts` na instância local exclusiva `127.0.0.1:55433/fechou_test`, após validar destino e container. Cria e apaga fixtures; o CI usa `test:integration:ci`. Não cobre concorrência financeira completa. | $\sim 5\text{s}$ | Ao alterar transações `Serializable` ou repositórios Prisma (roda automaticamente no GitHub Actions CI). |
| **`npx tsc --noEmit`** | Typecheck estrito de todo o repositório. | $\sim 3\text{s}$ | Obrigatório antes de todo Handoff. |

---

## 2. Testes Automatizados de Arquitetura (`ARCH-001` a `ARCH-006`)

Localizados em [`src/__tests__/architecture/dec-024-architecture.test.ts`](../src/__tests__/architecture/dec-024-architecture.test.ts), esses testes inspecionam o código-fonte estaticamente e funcionam como **guardrails executáveis**:

1. **`ARCH-001` — Pureza Estrita da Camada `domain/`:**
   - Verifica todos os arquivos em `src/modules/*/domain/**/*.ts` e `src/domain/**/*.ts`.
   - **Falha se:** Encontrar qualquer import de `@prisma/client`, `@/lib/db`, `@/shared/db`, `next/*`, `react` ou `../infrastructure/*` / `../application/*`.
2. **`ARCH-002` — Isolamento da Camada `application/` (Ports & UseCases):**
   - Verifica todos os arquivos em `src/modules/*/application/**/*.ts`.
   - **Falha se:** Encontrar import direto de `@/lib/db`, `@/shared/db` ou `../infrastructure/*` (toda persistência deve ocorrer via interfaces em `./ports/*`).
3. **`ARCH-003` — Encapsulamento entre os 6 Subdomínios (`src/modules/<subdominio>`):**
   - Verifica todos os arquivos em `src/modules/<modA>/**/*.ts`.
   - **Falha se:** `<modA>` importar diretamente arquivos internos de `<modB>/(domain|application|infrastructure)/*` sem passar pela fachada pública `@/modules/<modB>` (`index.ts`).
4. **`ARCH-004` — Route Handlers Finos e Catraca de Migração (`Ratchet Allowlist`):**
   - Verifica todos os arquivos `src/app/api/**/route.ts`.
   - **Falha se:** Uma rota fora da `LEGACY_ROUTES_PENDING_MIGRATION` importar `@/lib/db` ou `@/shared/db` diretamente.
   - **Catraca Anti-Regressão:** Se uma rota listada em `LEGACY_ROUTES_PENDING_MIGRATION` já foi migrada e não importa mais `db`, o teste **falha exigindo sua remoção da lista de legado** (garantindo que a dívida técnica só diminua).
5. **`ARCH-005` — Obrigatoriedade de `TransactionIsolationLevel.Serializable`:**
   - Verifica todos os arquivos que invocam `withSerializableRetry` ou `withSerializableTx`.
   - **Falha se:** O arquivo usar `withSerializableRetry` sem declarar `TransactionIsolationLevel.Serializable` (com três exceções atuais: fechamento, repasse e registro; o plano original de duas está pendente de reconciliação).
6. **`ARCH-006` — Proibição de `getSession()` Direto em Rotas Privadas (`DEC-014`):**
   - Verifica `src/app/api/**/route.ts` (exceto rotas de `/api/auth/*`).
   - **Falha se:** Uma rota privada chamar `getSession()` diretamente em vez de ler os headers injetados pelo Middleware (`x-salon-id`, `x-user-role`).

---

## 3. Pirâmide de Testes nas 4 Camadas (`DEC-024`)

| Nível | Alvo | Dependências Permitidas | Exemplos Obrigatórios |
| :--- | :--- | :--- | :--- |
| **1. Domínio (`domain/`)** | `ComissionEngine`, `DisponibilidadeEngine`, `RetentionPolicy`, `MessageEligibilityPolicy`, `ReguaComissaoPolicy` | Zero mocks, zero I/O (100% in-memory). | Modelos A/B/C, gorjeta 100%, ciclo médio de retorno de 2 meses, trava de cooldown de 15d e agendamento futuro. |
| **2. Aplicação (`application/use-cases/`)** | `FecharAtendimentoUseCase`, `CriarAgendamentoUseCase`, `ProcessarHookAgendamentoUseCase` | Fakes/Mocks tipados dos `Ports` (`I*Repository`, `IMessagingWebhookGateway`). | Ownership `DEC-021` (`403`), resiliência de falha no webhook (`EC-MSG-02`), bloqueio anti-IDOR (`BR-TEN-002`). |
| **3. Infraestrutura (`infrastructure/`)** | `Prisma*Repository` com `withSerializableTx` | Banco PostgreSQL real (Docker/CI). | Concorrência de duplo agendamento no mesmo slot e duplo saque de `SaldoProfissional` (`Promise.allSettled`). |
| **4. Adaptador HTTP (`src/app/api/**`)** | Route Handlers Finos + `middleware.ts` | Mock da fachada do módulo. | Validação de status HTTP (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`) e headers de tenant. |

## Evidência desta consolidação

Arquitetura: 12 PASS. Vitest: 355 PASS/3 SKIP (37 suítes PASS/1 SKIP). TypeScript, lint e build PASS. Os três casos PostgreSQL não foram executados. Os exemplos da pirâmide são cobertura desejada, não afirmação de suítes já existentes. Consulte [auditoria](execution/AUDIT-2026-10-19.md) e [estado](execution/STATE.md).

## PostgreSQL local disponível em 2026-10-19

Preparação, comandos e identidade estão em [Local-Database.md](Local-Database.md). As cinco migrations existentes foram aplicadas na instância exclusiva; os três testes de persistência passaram sem SKIP. Isso não comprova os testes futuros da REM-001E nem valida o Supabase remoto.
