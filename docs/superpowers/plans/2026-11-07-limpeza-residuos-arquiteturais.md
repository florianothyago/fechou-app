# Limpeza de Resíduos Arquiteturais e Arquivos Redundantes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar pastas vazias, arquivos redundantes, features zumbis de frontend em inglês e resíduos da Clean Architecture horizontal antiga, consolidando a aderência ao Monólito Modular com Clean Architecture (`DEC-024` / `DEC-025`) e mantendo a integridade de todas as suítes de teste.

**Architecture:** A estrutura do projeto é alinhada com as decisões `DEC-024` e `DEC-025`. Os resíduos de arquitetura horizontal (`src/domain`, `src/application`, `src/infrastructure` na raiz de `src/`) são eliminados, movendo o teste unitário de comissão para o subdomínio vertical `src/modules/financeiro/domain/comissao/__tests__/`. Features obsoletas em inglês em `src/features/` são podadas, e a documentação é higienizada mantendo apenas fontes canônicas de verdade.

**Tech Stack:** Next.js 16 (App Router), TypeScript, Vitest, Prisma, Tailwind CSS v4.

**Spec:** [`docs/specs/cleanup/CLEANUP-RESIDUOS-2026-11-07.md`](../specs/cleanup/CLEANUP-RESIDUOS-2026-11-07.md)

## Global Constraints

- O arquivo `CLAUDE.md` em `app/` é estritamente não rastreado (*untracked*) e não pode ser adicionado, alterado ou excluído.
- As portas locais de banco e dev (`55434` para dev e `55435` para testes `fechou_e2e`) não devem ser alteradas.
- Todas as alterações de código devem passar com 100% de sucesso nos gates de arquitetura (`npm run test:arch`), tipos (`npx tsc --noEmit`), lint (`npm run lint`), plano (`npm run check:plan`) e testes (`npx vitest run`).
- As imagens e vídeos em `auditoria-20261104/` devem ser preservadas a pedido do usuário (apenas subpastas vazias `worker-*` internas são removidas).

## Review Focus

1. Garantir que nenhuma rota ou componente ativo importe arquivos de `src/features/{booking, catalog, identity, professional, crm}` antes de deletá-los.
2. Garantir que `src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts` mantenha 100% de cobertura e passe no Vitest com imports relativos válidos.
3. Garantir que a exclusão de `src/domain/` não quebre a fitness function `ARCH-001` em `src/__tests__/architecture/dec-024-architecture.test.ts`.
4. Garantir que a exclusão de `docs/Decisions.md` e dos atalhos `Current-State.md` e `TAREFAS.md` não deixe referências quebradas validadas por `npm run check:plan`.
5. Garantir que `bun.lock` seja removido do rastreamento do Git sem afetar o `package-lock.json` ou `package.json`.

---

### Task 1: Limpeza de Pastas Vazias e Arquivos Transientes na Raiz do Repositório

**Files:**
- Delete: `app/src/application/ports`
- Delete: `app/src/application/usecases`
- Delete: `app/src/infrastructure/repositories/__tests__`
- Delete: `app/src/infrastructure/repositories`
- Delete: `app/src/infrastructure`
- Delete: `app/src/application`
- Delete: `app/.claude/worktrees`
- Delete: `app/.claude`
- Delete: `../.claude`
- Delete: `../worktrees/assets`
- Delete: `../comparar-lab-app.html`
- Delete: `app/artifacts`
- Modify: `app/bun.lock` (remover do git tracking)

**Interfaces:**
- Consumes: Diretórios e arquivos identificados no inventário.
- Produces: Árvore de arquivos limpa de diretórios vazios e transientes.

- [x] **Step 1: Remover pastas vazias de Clean Architecture e worktrees**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
rm -rf src/application src/infrastructure .claude
rm -rf ../.claude ../worktrees/assets
find ../auditoria-20261104 -type d -empty -name "worker-*" -delete
```

- [x] **Step 2: Remover arquivos transientes e artefatos de teste**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
rm -rf artifacts
rm -f ../comparar-lab-app.html
```

- [x] **Step 3: Remover bun.lock do rastreamento do Git**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
git rm bun.lock
```

- [x] **Step 4: Verificar integridade da árvore**

Run: `find /Users/thyago/Documents/Projects/Fechou/app/src -type d -empty`
Expected: Nenhuma pasta vazia retornada em `src/`.

---

### Task 2: Eliminação dos Resíduos da Clean Architecture Horizontal Antiga (`src/domain/`)

**Files:**
- Create: `app/src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts`
- Delete: `app/src/domain/comissao/__tests__/ComissionEngine.test.ts`
- Delete: `app/src/domain/comissao/ComissionEngine.ts`
- Delete: `app/src/domain/comissao/types/index.ts`
- Delete: `app/src/domain`

**Interfaces:**
- Consumes: `src/modules/financeiro/domain/comissao/ComissionEngine.ts` e `types/`.
- Produces: Teste de domínio de comissão posicionado no subdomínio vertical correto (`src/modules/financeiro`).

- [x] **Step 1: Mover o teste de comissão para dentro do subdomínio financeiro**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
mkdir -p src/modules/financeiro/domain/comissao/__tests__
mv src/domain/comissao/__tests__/ComissionEngine.test.ts src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts
```

- [x] **Step 2: Remover pasta src/domain/ obsoleta**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
rm -rf src/domain
```

- [x] **Step 3: Executar o teste movido no Vitest**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npx vitest run src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts`
Expected: 9 passed (9).

- [x] **Step 4: Executar suíte de arquitetura para validar ARCH-001**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npm run test:arch`
Expected: 21 passed (21).

---

### Task 3: Poda de Features Zumbis de Frontend em Inglês (`src/features/`)

**Files:**
- Delete: `app/src/features/booking/`
- Delete: `app/src/features/catalog/`
- Delete: `app/src/features/identity/`
- Delete: `app/src/features/professional/`
- Delete: `app/src/features/crm/`

**Interfaces:**
- Consumes: Nada.
- Produces: `src/features/` enxuta contendo apenas features ativas do sistema v3.

- [x] **Step 1: Confirmar ausência de imports externos**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && grep -rn --exclude-dir=node_modules --exclude-dir=.next "from '@/features/booking" "from '@/features/catalog" "from '@/features/identity" "from '@/features/professional" "from '@/features/crm" src/ tests/ || true`
Expected: Apenas referências internas entre si ou zero ocorrências.

- [x] **Step 2: Remover diretórios das features obsoletas**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
rm -rf src/features/booking src/features/catalog src/features/identity src/features/professional src/features/crm
```

- [x] **Step 3: Validar compilação TypeScript e Lint**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npx tsc --noEmit && npm run lint`
Expected: 0 erros em ambas as verificações.

---

### Task 4: Limpeza e Consolidação de Documentação Redundante

**Files:**
- Modify: `app/docs/Architecture.md` (ajustar links para `adr/README.md` e `execution/STATE.md`)
- Modify: `app/docs/Documentation-Model.md` (ajustar referência de ADR para `adr/README.md`)
- Modify: `app/docs/product/reference/Roadmap-source.md` (ajustar referências de `Decisions.md` para `adr/README.md`)
- Delete: `app/docs/Decisions.md`
- Delete: `app/docs/Current-State.md`
- Delete: `app/docs/TAREFAS.md`

**Interfaces:**
- Consumes: Arquivos canônicos em `docs/adr/`, `docs/execution/`.
- Produces: Documentação limpa sem ponteiros redundantes ou ADRs desatualizadas duplicadas.

- [x] **Step 1: Atualizar referências remanescentes em docs**

Em `app/docs/Architecture.md`, `app/docs/Documentation-Model.md` e `app/docs/product/reference/Roadmap-source.md`, substituir referências a `Decisions.md`, `Current-State.md` e `TAREFAS.md` por seus destinos canônicos (`adr/README.md`, `execution/STATE.md`, `execution/WORK-QUEUE.json`).

- [x] **Step 2: Deletar os arquivos markdown obsoletos e ponteiros**

```bash
cd /Users/thyago/Documents/Projects/Fechou/app
rm -f docs/Decisions.md docs/Current-State.md docs/TAREFAS.md
```

- [x] **Step 3: Validar integridade dos links documentais com check:plan**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npm run check:plan`
Expected: `Fila vigente válida: ... check:plan concluído com sucesso`.

---

### Task 5: Verificação Global de Integridade e Gates Finais

**Files:**
- N/A (Execução de verificação em todo o repositório)

**Interfaces:**
- Consumes: Todos os arquivos do projeto.
- Produces: Prova de conformidade de todos os gates de teste.

- [x] **Step 1: Executar Fitness Functions Arquiteturais**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npm run test:arch`
Expected: 21 passed (21).

- [x] **Step 2: Executar Verificação Estrita de Tipos**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npx tsc --noEmit`
Expected: 0 erros.

- [x] **Step 3: Executar Linter**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npm run lint`
Expected: 0 erros / avisos.

- [x] **Step 4: Executar Suíte de Testes Unitários e Casos de Uso**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && npx vitest run`
Expected: Todas as suítes passam com sucesso.

- [x] **Step 5: Executar Suíte de Integração PostgreSQL (porta 55435)**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && node scripts/e2e-postgres.mjs integration`
Expected: 100% dos testes de integração passam.

- [x] **Step 6: Inspecionar Git Status**

Run: `cd /Users/thyago/Documents/Projects/Fechou/app && git status`
Expected: Somente remoções e movimentações intencionais; `CLAUDE.md` permanece untracked.
