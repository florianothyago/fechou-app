---
tags: [fechou, adr, dec-024, modular-monolith, clean-architecture, hexagonal, fitness-functions]
created: 2026-10-19
updated: 2026-10-19
status: vigente
supersedes: [DEC-004, DEC-017]
---

# DEC-024 — Arquitetura de Monolito Modular com Camadas Clean/Hexagonal por Subdomínio

> **Objetivo deste documento:** Definir o padrão arquitetural obrigatório do **Fechou** (`src/modules/*` e `src/shared/*`), suas 6 fronteiras de subdomínio, as 3 camadas internas por módulo e as **6 Fitness Functions (`ARCH-001` a `ARCH-006`)** verificadas automaticamente por testes de arquitetura.

---

## 1. Contexto e Problema
Durante a fase inicial de desenvolvimento agêntico, 39 Route Handlers (`src/app/api/**/route.ts`) passaram a conter chamadas diretas ao Prisma, validações de negócio duplicadas e transações incompletas. Para que múltiplos agentes/modelos evoluam o sistema sem colisão de contexto nem regressão de invariantes (`multi-tenant`, `Serializable`, `soft-delete`), o código precisa de fronteiras modulares rígidas e verificáveis por testes automatizados.

---

## 2. Decisão Técnica

Adota-se o padrão de **Monolito Modular com Camadas Clean/Hexagonal por Subdomínio**:

### 2.1. Macro-Arquitetura: 6 Subdomínios de Negócio (`src/modules/`) + Fundação (`src/shared/`)

```text
src/
├── shared/                        # Infraestrutura técnica agnóstica de subdomínio
│   ├── db/                        # Singleton PrismaClient + Transaction helpers
│   ├── serializable-retry/        # Helper withSerializableTx (força IsolationLevel.Serializable + retry P2034)
│   ├── civil-time/                # Utilitários UTC wall-clock (agenda-time)
│   ├── events/                    # Contrato de DomainEvent / In-Process Event Bus
│   ├── errors/                    # DomainError, NotFoundError, ForbiddenTenantError, ConflictError
│   └── http/                      # getRequestTenantContext, mapErrorToHttpResponse, rate-limit
│
└── modules/                       # 6 Subdomínios Verticais de Negócio
    ├── identidade/                # Auth, Sessão, Convites (DEC-023), Salão e Horários
    ├── catalogo/                  # Profissionais, Serviços, Adicionais/Upsells e Réguas A/B/C
    ├── clientes/                  # CRM 360, Ciclo Inteligente de Retorno e Elegibilidade de Reativação
    ├── agenda/                    # DisponibilidadeEngine, Reservas, Reagendamento, Bloqueios e Status
    ├── financeiro/                # ComissionEngine, Fechamento, Ledger, Saldos/Repasses e Caixa Dia/Mês
    └── comunicacao/               # Hooks da Agenda, Campanhas, Outbox Auditável, WebhookAdapter e wa.me
```

### 2.2. Micro-Arquitetura: 3 Camadas Internas por Subdomínio

Dentro de cada `src/modules/<subdominio>/`:
1. **`domain/` (Núcleo Puro):** Entidades, Value Objects, Políticas e Engines (`ComissionEngine`, `DisponibilidadeEngine`, `RetentionPolicy`, `MessagePolicy`). **Zero imports** de `@prisma/client`, `db`, `next/*` ou `react`.
2. **`application/` (Orquestração e Contratos):**
   - `ports/`: Interfaces TypeScript (`I*Repository`, `IMessagingGateway`).
   - `use-cases/`: Casos de uso atômicos que recebem DTO + `salonId`, coordenam o `domain/` e persistem via `ports/`. **Zero imports diretos** de instância Prisma (`db`).
3. **`infrastructure/` (Adaptadores Concretos):**
   - `Prisma*Repository`: Implementa os Ports exigindo `salonId`, filtrando `ativo: true` e encapsulando escritas críticas em `withSerializableTx`.
   - `WebhookMessagingAdapter`: Implementa o envio HTTP externo com timeout e fallback seguro.
4. **`index.ts` (Fachada Pública do Módulo):** Único ponto de entrada permitido para Route Handlers (`src/app/api/**`) e para comunicação entre subdomínios.

---

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)

| Camada | `DO` (Obrigatório) | `DON'T` (Estritamente Proibido) |
| :--- | :--- | :--- |
| **`domain/`** | Escrever funções/classes 100% puras e determinísticas com tipos nativos TS. | Importar `@prisma/client`, `src/shared/db`, `src/lib/db`, `next/server` ou `infrastructure/`. |
| **`application/`** | Depender apenas de `../domain/*`, `./ports/*` e `src/shared/(errors\|civil-time\|events)`. | Importar `db` diretamente ou instanciar classes de `../infrastructure/*` dentro de um UseCase. |
| **`infrastructure/`** | Filtrar por `salonId`, respeitar `ativo: true` e usar `withSerializableTx` (com `IsolationLevel.Serializable`). | Omitir `salonId` em queries/updates ou chamar `db.$transaction` sem `IsolationLevel.Serializable` em fluxos concorrentes. |
| **`src/app/api/**`** | Ler `x-salon-id`/`x-user-role` via helper, validar input, chamar `src/modules/<mod>/index.ts` e retornar HTTP. | Escrever regras de negócio, cálculos financeiros ou queries `db.<model>.*` dentro de `route.ts`. |

---

## 4. Verificação Automatizada (*Architectural Fitness Functions*)

A suíte [`src/__tests__/architecture/dec-024-architecture.test.ts`](../../src/__tests__/architecture/dec-024-architecture.test.ts) (`npm run test:arch`) executa 6 verificações estáticas obrigatórias:
- **`ARCH-001`:** Proíbe imports de Prisma/Next/React/Infra dentro de `src/modules/*/domain/**`.
- **`ARCH-002`:** Proíbe imports diretos de `db` ou `infrastructure/` dentro de `src/modules/*/application/**`.
- **`ARCH-003`:** Proíbe imports cruzados diretos entre pastas internas de módulos distintos (`modules/A` $\not\rightarrow$ `modules/B/infrastructure`).
- **`ARCH-004`:** Garante que Route Handlers migrados não importem `db` diretamente (mecanismo de Catraca / *Ratchet Allowlist*).
- **`ARCH-005`:** Garante que todo uso de `withSerializableRetry` / `withSerializableTx` declare explicitamente `TransactionIsolationLevel.Serializable`.
- **`ARCH-006`:** Proíbe chamadas diretas a `getSession()` em Route Handlers privados (`DEC-014`).

## Emenda factual de execução — 2026-10-20

REM-001E e WP-002..WP-006 foram implementadas na branch isolada `codex/fechou-waves-20261019`. As seis fronteiras de módulo descritas nesta ADR estão presentes; allowlists ARCH-004 e ARCH-005 vazias, preservando `/api/health` como infraestrutura. A suíte arquitetural tem 13 casos, incluindo negativos. Os validadores são sentinelas estáticas e não provam isolamento tenant/concorrência; esses critérios foram verificados com PostgreSQL real descartável. A Outbox/recibo segue DA-01.A em sua emenda na DEC-025: gravação atômica no produtor, processamento e envio externos somente após commit.
