---
title: Fechou - Technical Guidelines
type: reference
status: current
knowledge_kind: reusable
project: Fechou
area: architecture
created: 2026-07-25
updated: 2026-10-19
source_of_truth: true
tags: [fechou, guidelines, stack, modular-monolith, clean-architecture]
---

# Technical Guidelines

> **Objetivo deste documento:** Definir os padrões de engenharia, regras de dependência entre camadas e boas práticas de implementação que **todos os agentes de IA e desenvolvedores** devem seguir no repositório do **Fechou**, garantindo conformidade com a arquitetura de **Monolito Modular com Clean/Hexagonal por Subdomínio (`DEC-024`)**.

---

## 1. Organização de Código e Regras de Camadas (`DEC-024`)

O código de negócio deve ser organizado verticalmente por subdomínio em `src/modules/<subdominio>/` (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao`) e recursos técnicos puros em `src/shared/`.

### 1.1. As 3 Camadas Internas de Cada Módulo

| Camada | Diretório | O que deve conter | O que é PROIBIDO |
| :--- | :--- | :--- | :--- |
| **1. Domínio (`domain/`)** | `src/modules/<mod>/domain/` | Regras de negócio puras, cálculos matemáticos, máquinas de estado de status, codecs puros, validações de invariantes e tipos de domínio. | Importar `@prisma/client`, `@/shared/db`, `next/server`, `Request`/`Response`, `application/` ou `infrastructure/`. |
| **2. Aplicação (`application/`)** | `src/modules/<mod>/application/` | `ports/` (interfaces de repositório, `IDurableOperation<Tx>`, `IUnitOfWork<Tx>` e DTOs sem Prisma/HTTP) e `use-cases/` (orquestração transacional e de regras). | Importar o cliente Prisma (`db`), `@prisma/client`, `infrastructure/` ou manipular objetos HTTP (`NextRequest`, `NextResponse`, `URLSearchParams`). |
| **3. Infraestrutura (`infrastructure/`)** | `src/modules/<mod>/infrastructure/` | Implementações concretas dos Ports (`Prisma*Repository.ts`, `Prisma*Tx.ts`), SQL locks/leases/fencing, serviços de criptografia/JWT e `PrismaOperationRunner`. | Importar ou chamar motores de decisão/cálculo (`ComissionEngine`, `DisponibilidadeEngine`, `AgendamentoStatusMachine`, `RetentionPolicy`, `CatalogPolicy`, `MessagePolicy`) ou retornar objetos HTTP. |
| **API Pública (`index.ts`)** | `src/modules/<mod>/index.ts` | Exporta os casos de uso já instanciados com seus adaptadores padrão e os tipos públicos do módulo. | Usar `export { ... } from './infrastructure/...'` (reexport direto de infraestrutura). |

### 1.2. Route Handlers Finos (`src/app/api/**/route.ts`)
Os Route Handlers do Next.js são exclusivamente **adaptadores HTTP (Thin Controllers)**:
- Devem ter entre 15 e 30 linhas.
- **Responsabilidades únicas:**
  1. Extrair o contexto autenticado dos headers sanitizados pelo middleware (`x-salon-id`, `x-user-id`, `x-user-role`, `x-profissional-id`).
  2. Fazer o parse/validação estrutural dos parâmetros de entrada (query/body).
  3. Invocar o caso de uso exportado por `src/modules/<modulo>/index.ts`.
  4. Mapear o retorno ou erro semântico (`AppError`) para `NextResponse.json(...)`.
- **Nunca** decodifique o cookie JWT novamente na rota e **nunca** chame `db.*` direto dentro de `src/app/api/**`.

---

## 2. Persistência, Multi-Tenancy e Concorrência (Prisma 6 + PostgreSQL)

### 2.1. Multi-Tenancy Obrigatório por Contrato (`BR-TEN-001`, `BR-TEN-002`)
- Todo método de repositório em `infrastructure/` (exceto rotas explicitamente públicas resolvidas por `slug` do salão) deve exigir `salonId: string` como parâmetro obrigatório.
- Ao vincular ou atualizar entidades relacionadas (ex.: vincular um `adicionalId` a um `servicoId`, ou criar uma `ReguaComissao`), o repositório deve verificar que **todas as entidades envolvidas pertencem ao mesmo `salonId`** na mesma transação ou query.

### 2.2. Exclusão Lógica (`ativo: true` — `DEC-010`)
- Profissionais, clientes, serviços e adicionais utilizam soft-delete (`ativo = false`).
- Listagens operacionais, buscas de disponibilidade, login/convite de profissional e vínculos de catálogo devem filtrar `ativo: true` por padrão.
- Queries de leitura histórica (como agendamentos passados, comissões e ledger) preservam a referência ao registro mesmo após sua inativação.

### 2.3. Transações `Serializable` e Retry (`DEC-016`)
- Operações críticas sujeitas a condições de corrida — **criação de agendamento, reagendamento, criação de bloqueio, fechamento de atendimento e pagamento de saldo** — devem obrigatoriamente usar `withSerializableRetry` combinado com `Prisma.TransactionIsolationLevel.Serializable`:
  ```typescript
  import { Prisma } from '@prisma/client'
  import { db } from '@/shared/db/client'
  import { withSerializableRetry } from '@/shared/db/serializable-retry'

  await withSerializableRetry(() =>
    db.$transaction(
      async (tx) => {
        // Operações atômicas verificando salonId e status esperado
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )
  )
  ```
- **Atenção:** Nunca chame `withSerializableRetry(() => db.$transaction(...))` sem passar `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` no segundo argumento de `$transaction`.

### 2.4. Dinheiro em Centavos e Horário Civil UTC
- O banco persiste dinheiro em centavos (`Int`) e percentuais em basis points (`Int`) via adaptador em `db.ts`. Cálculos em `domain/` arredondam para 2 casas decimais (`Math.round(v * 100) / 100`).
- Datas e horários operacionais seguem a convenção de **horário civil codificado em UTC** (`parseLocalDateTime`, `parseLocalDateOnly`, `minutosDoDia`, `formatHoraAgendamento`). Nunca use `new Date().setHours(0,0,0,0)` ou `toLocaleTimeString` sem `timeZone: 'UTC'` em rotas de API.

---

## 3. Frontend: Next.js 16, React 19 e Tailwind CSS v4

### 3.1. Estado Atual vs. Diretriz para Componentes e Páginas
- **Estado atual no repositório (2026-10-19):** As 14 páginas em `src/app/**/page.tsx` estão implementadas como Client Components (`'use client'`) consumindo os Route Handlers via `fetch`. Embora `zustand` e `@tanstack/react-query` estejam listados no `package.json`, ainda não são utilizados no código atual.
- **Diretriz para novas implementações e refatorações:**
  - **Zero lógica de domínio na UI:** Componentes React nunca devem recalcular regras financeiras complexas (ex.: desconto de comanda ou rateio de fatias) de forma divergente do backend.
  - **Não duplicar fluxos em Drawers vs. Páginas:** Evite manter formulários duplicados para o mesmo CRUD (como ocorreu entre `/cadastros` e `ConfigDrawer`, e entre `/onboarding` e `OnboardingWizard`). Extraia um único componente de formulário compartilhado.
  - **Evitar múltiplos fetches de sessão:** Centralize a leitura de `/api/auth/me` para não disparar requisições redundantes na mesma montagem de página.

### 3.2. Tailwind CSS v4 (CSS-First)
- O projeto utiliza **Tailwind CSS v4** (`@import "tailwindcss";` e diretiva `@theme inline` em [`src/app/globals.css`](../src/app/globals.css)).
- **Fonte única de tema:** Todas as cores e tokens visuais devem vir das variáveis CSS definidas em `src/app/globals.css` (`bg-background`, `text-foreground`, `bg-card`, `bg-primary`, `text-muted-foreground`, etc.).
- **Evitar hexadecimais hardcoded e configs v3:** Não adicione novos ternários `isDay ? 'bg-[#FAF9F6]' : 'bg-[#1A1C23]'` nem estilos inline `style={{ background: ... }}`. O arquivo legado `tailwind.config.ts` (padrão v3) está marcado para remoção.
- **Acessibilidade móvel:** Mantenha `font-size: 16px` nos controles de formulário móveis (`input`, `select`, `textarea`) para evitar zoom automático persistente no iOS Safari, sem bloquear o pinch-to-zoom do usuário (`maximum-scale` não deve ser usado).

### 3.3. Estrutura e regras do front-end (`DEC-031`, [UI-FUND-01](specs/mvp-v3/ui/fundacao/UI-FUND-01-METODOLOGIA.md))
- **Área por conceito de negócio, em português:** `src/features/<area>/` com `index.ts` (fachada com exports explícitos, sem `export *`), `api/` (HTTP + zod), `model/` (funções puras), `hooks/` (leitura e comando), `screens/` (composição, sem `fetch`), `components/` (props entram, JSX sai). `src/app/**/page.tsx` só importa fachadas.
- **Propriedade:** visual sem regra → `src/components/v3`; formatação pt-BR genérica → `src/features/shared/formato`; conceito de negócio → área dona; infraestrutura de dados → `src/features/shared/{http,query,live,commands}`; ajudante de teste → `tests/helpers/ui/`.
- **Catraca `npm run test:ui`:** `UI-001` `text-[Npx]`, `UI-002` hex literal, `UI-003` `rounded-[Npx]`, `UI-004` `.tsx` acima de 400 linhas (alerta), `UI-005` ganho travado, `UI-006` import interno de outra área, `UI-007` ciclo entre áreas, `UI-008` violação de camada. Dívida congelada em `src/__tests__/ui/design-system-baseline.json`; `node scripts/ui-ratchet.mjs --write` regrava e recusa aumento sem `--allow-increase "<motivo>"`. Falso positivo: `// ui-ratchet-ignore UI-00N: <motivo>` na linha anterior.

---

## 4. Qualidade, Testes e Guardas Arquiteturais (Vitest)

Toda alteração deve respeitar a pirâmide de testes alinhada às camadas da `DEC-024` (detalhada em [`Testing.md`](Testing.md)):

1. **Testes Unitários de Domínio (`domain/`):** Obrigatórios para cálculos financeiros, disponibilidade, duração e transições de status. Zero mocks de banco.
2. **Testes de Caso de Uso (`application/`):** Testam a orquestração de negócio, permissões de papel (`gestor` vs `profissional`) e validações injetando um Port em memória/mockado.
3. **Testes de Integração Real (`tests/integration/`):** Executados contra PostgreSQL 16 real (`RUN_POSTGRES_INTEGRATION=1`) para validar migrations, constraints SQL, isolamento entre dois tenants e concorrência `Serializable`.
4. **Testes de Guarda Arquitetural (*Fitness Functions*):** Garantem que `domain/` continue puro, que `src/app/api/**` não acesse o Prisma diretamente e que não surjam motores de cálculo paralelos.

---

## 5. Higiene Estrutural do Repositório e Prevenção de Resíduos

Para preservar a arquitetura limpa e evitar a degradação do código por acúmulo de artefatos obsoletos ou diretórios órfãos:

1. **Zero Arquitetura Horizontal Espalhada:** É estritamente proibido criar pastas `domain/`, `application/` ou `infrastructure/` soltas na raiz de `src/`. Todo código de domínio ou aplicação pertence verticalmente a um dos 6 módulos canônicos (`src/modules/<subdominio>/`) ou à infraestrutura pura em `src/shared/`.
2. **Zero Features Zumbis/Duplicadas no Frontend:** Não criar nem manter diretórios legados em inglês (ex.: `src/features/booking/`, `src/features/catalog/`, `src/features/identity/`, `src/features/professional/`, `src/features/crm/`) concorrendo com as features ativas do Design System em português (`reserva/`, `cadastros/`, `login/`, `onboarding/`, `profissional/`, `customers/`, `finance/`).
3. **Padrão de Gerenciador de Pacotes Único (`npm`):** O projeto utiliza estritamente `npm` e `package-lock.json`. É expressamente proibido commitar arquivos de lock concorrentes (`bun.lock`, `yarn.lock`, `pnpm-lock.yaml`).
4. **Zero Arquivos Markdown Ponteiros:** Evitar criar documentos markdown de atalho redundantes (arquivos de poucas linhas que apenas apontam para outros). A documentação deve manter fontes canônicas de verdade em `docs/adr/` (decisões), `docs/execution/` (estado e fila) e `docs/modules/` (especificações de módulos).
5. **Varredura e Limpeza de Diretórios Vazios:** Diretórios sem arquivos executáveis ou documentação devem ser removidos; não manter pastas de testes, usecases ou ports vazias como placeholders.
