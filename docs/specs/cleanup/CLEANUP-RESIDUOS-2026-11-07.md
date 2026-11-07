# Especificação Técnica: Limpeza de Resíduos Arquiteturais e Arquivos Redundantes

> **Status:** Aprovado para implementação  
> **Data:** 2026-11-07  
> **Autoridade:** DEC-024, DEC-025, DEC-028  
> **Área:** Arquitetura, Governança e Higiene do Repositório  

---

## 1. Contexto e Motivação

Durante a evolução do **Fechou**, o sistema passou por duas grandes transições estruturais:
1. **Transição de Backend (Outubro/2026):** De uma tentativa de *Clean Architecture* horizontal global (`src/domain`, `src/application`, `src/infrastructure`) para o padrão oficial de **Monólito Modular com Fatias Verticais (`DEC-024` e `DEC-025`)**, no qual todo o domínio vive nos 6 subdomínios em `src/modules/<subdominio>/`.
2. **Transição de Frontend (Novembro/2026):** De protótipos de tela preliminares em inglês (`src/features/{booking, catalog, identity, professional, crm}`) para o **Design System v3 fiel ao Lab (`DEC-028`)**, com fluxos e nomenclatura em português (`reserva`, `cadastros`, `profissional`, `inicio`, `onboarding`, `gestora-mobile`, `customers`, `finance`).

Essas migrações deixaram para trás:
- Pastas vazias e resíduos de camadas antigas na raiz de `src/`;
- Features de frontend zumbis que não são importadas por nenhuma rota do Next.js;
- Arquivos markdown monolíticos descontinuados (`docs/Decisions.md`) e ponteiros redundantes (`docs/Current-State.md`, `docs/TAREFAS.md`);
- Arquivos temporários e artefatos de teste (`comparar-lab-app.html`, `bun.lock`, `app/artifacts/`).

As capturas de tela e vídeos em `auditoria-20261104/` **serão mantidos** a pedido do usuário para refinamento futuro das telas, mas suas 17 subpastas vazias (`worker-*`) serão higienizadas.

---

## 2. Escopo do Trabalho

### 2.1. O que será removido (Delete)
1. **Pastas Vazias:**
   - `app/src/application/` (e subpastas `ports/`, `usecases/`)
   - `app/src/infrastructure/` (e subpastas `repositories/__tests__/`)
   - `app/.claude/worktrees/`
   - `.claude/` (na raiz do projeto)
   - `worktrees/assets/`
   - Pastas vazias `auditoria-20261104/**/worker-*`
2. **Arquivos Transientes / Mortos:**
   - `comparar-lab-app.html` (93 KB na raiz)
   - `app/bun.lock` (357 KB rastreado indevidamente no git)
   - `app/artifacts/` (arquivos json/md ignorados de testes de outubro)
3. **Features Zumbis de Frontend em Inglês (`app/src/features/`):**
   - `src/features/booking/` (substituído por `src/features/reserva/`)
   - `src/features/catalog/` (substituído por `src/features/cadastros/`)
   - `src/features/identity/` (substituído por `src/app/login/` e `src/features/onboarding/`)
   - `src/features/professional/` (substituído por `src/features/profissional/`)
   - `src/features/crm/` (substituído por `src/features/customers/` e `src/modules/comunicacao/`)
4. **Documentos Markdown Redundantes:**
   - `app/docs/Decisions.md` (substituído integralmente pelo catálogo em `app/docs/adr/`)
   - `app/docs/Current-State.md` (ponteiro redundante para `docs/execution/STATE.md`)
   - `app/docs/TAREFAS.md` (ponteiro redundante para `docs/execution/WORK-QUEUE.json`)

### 2.2. O que será movido / reorganizado (Relocate)
1. `src/domain/comissao/__tests__/ComissionEngine.test.ts`  
   → `src/modules/financeiro/domain/comissao/__tests__/ComissionEngine.test.ts`
2. Após o teste ser movido, remover a pasta obsoleta `src/domain/` por completo.

### 2.3. O que será mantido intacto (Keep)
1. `auditoria-20261104/`: Imagens, capturas, vídeos, achados brutos e scripts de suporte (apenas pastas vazias internas serão podadas).
2. `CLAUDE.md` em `app/`: Não rastreado (*untracked*), permanece intocado.
3. Todas as portas de banco e dev locais (`55434`, `55435`).
4. As features ativas em `src/features/` (`reserva`, `cadastros`, `profissional`, `inicio`, `onboarding`, `gestora-mobile`, `customers`, `finance`, `agenda`, `configuracoes`, `shared`, `shell`).

---

## 3. Critérios de Aceite e Verificações (*Fitness Functions*)

1. **`npm run test:arch` (21/21 PASS):** Nenhuma violação das regras `ARCH-001` a `ARCH-007`.
2. **`npx tsc --noEmit` (0 erros):** Nenhuma quebra de tipos após remoção das pastas zumbis e migração do teste de comissão.
3. **`npm run lint` (0 erros):** Nenhuma referência a módulos ou imports inexistentes.
4. **`npm run check:plan` (PASS):** Nenhuma referência de link quebrada em `docs/`.
5. **`npx vitest run` (100% PASS):** O teste de `ComissionEngine` roda e passa dentro de `src/modules/financeiro/domain/comissao/__tests__/`. Os 16 testes isolados das 4 features mortas deixam de rodar sem qualquer impacto nas features reais.
6. **`node scripts/e2e-postgres.mjs integration` (100% PASS):** Suíte de integração PostgreSQL na porta 55435 íntegra.
