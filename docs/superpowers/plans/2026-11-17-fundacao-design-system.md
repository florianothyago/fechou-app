# Fundação do Design System (UI-FUND) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tornar o design system v3 regra verificada por teste (tokens de tipografia/cor/raio + catraca `test:ui` + prova visual), migrando o código atual sem mudar nenhum pixel.

**Architecture:** Tokens novos em `@theme static` de `src/app/globals.css` geram utilities Tailwind v4 (`text-label`, …). Um teste Vitest de catraca conta valores fora do sistema por arquivo contra uma baseline JSON gerada por script. Codemods trocam apenas valores idênticos a tokens; uma suíte Playwright local compara `/dev/kit` por pixel antes/depois.

**Tech Stack:** Next.js 16.4, Tailwind CSS v4 (`@tailwindcss/postcss`), Vitest, Playwright 1.x + `@axe-core/playwright` 4.14.0, Node ESM scripts.

**Spec:** [`docs/specs/mvp-v3/ui/UI-FUND-DESIGN-SYSTEM.md`](../../specs/mvp-v3/ui/UI-FUND-DESIGN-SYSTEM.md) · ADR [`DEC-031`](../../adr/DEC-031-Metodo-de-Telas-Catraca-Ficha-e-Prova.md)

## Global Constraints

- Branch `florianothyago/ui-ux`; nunca commitar na `main`; preservar trabalho concorrente.
- Nenhuma mudança visual: migração só troca valor por token de **valor idêntico**.
- Escala exata (spec): micro 11, caption 11.5, meta 12, label 12.5, body-sm 13, body 13.5, body-lg 14, button 14.5, title-sm 15, title 17, title-lg 19, heading 22, display-sm 30, display 32, display-lg 40, hero 46 (px).
- Raios: chip 12, card 18, panel 24, tile 26, hero 32 (px) — já existem em `@theme static`.
- Varredura: `src/features/**`, `src/components/v3/**`, `src/app/**`, extensões `.ts`/`.tsx`, excluindo `*.test.*`, `__tests__/` e `src/components/ui/**`.
- Limite de arquivo `UI-004`: 400 linhas (`.tsx`).
- Gates de shutdown: `npm run test:arch`, `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run check:plan`, `npm run test:ui`, `npm run build`.

## Review Focus

1. Token com nome igual a cor (`text-purple` é cor) — nenhum token tipográfico pode colidir com `--color-*`; teste em Task 1.
2. Classe com variante (`sm:text-[13px]`, `md:rounded-[18px]`, `hover:text-[#907AD6]`) — codemod preserva o prefixo; teste em Task 4.
3. Hex dentro de `style={{}}`/SVG `stopColor`/`fill` não aceita utility — usar `var(--token)`; prova pixel em Task 5.
4. `text-[13px]` dentro de template string / `cn()` condicional — codemod textual cobre; `tsc` + varredura pós-codemod com `rg` em Task 4.
5. Baseline desatualizada após melhoria (contagem cai e ninguém regrava) — `UI-005` falha; teste negativo em Task 2.

---

### Task 1: Tokens da escala tipográfica

**Files:**
- Modify: `src/app/globals.css` (bloco `@theme static`, linhas ~81-94)
- Test: `src/__tests__/ui/tokens.test.ts`

**Interfaces:**
- Produces: utilities `text-micro|caption|meta|label|body-sm|body|body-lg|button|title-sm|title|title-lg|heading|display-sm|display|display-lg|hero`; mapa `TYPE_SCALE: Record<string, string>` exportado de `scripts/ui-design-tokens.mjs` (`{ '11px': 'micro', ... }`) e `RADIUS_SCALE` (`{ '12px': 'chip', '18px': 'card', '24px': 'panel', '26px': 'tile', '32px': 'hero' }`).

- [ ] **Step 1: Teste falhando** — em `tokens.test.ts`, `it.each(TYPE)` onde `TYPE` são os 16 pares da escala: `expect(decl(themeStatic, '--text-<nome>')).toBe('<valor>')`; e `it('nenhum token tipográfico colide com cor')`: para cada nome, `expect(decl(themeInline, '--color-<nome>')).toBeUndefined()`.
- [ ] **Step 2:** `npx vitest run src/__tests__/ui/tokens.test.ts` → FAIL (tokens ausentes).
- [ ] **Step 3:** Adicionar os 16 `--text-*` em `@theme static`; criar `scripts/ui-design-tokens.mjs` com `TYPE_SCALE` e `RADIUS_SCALE` (fonte única para teste, catraca e codemods).
- [ ] **Step 4:** Teste PASS; `npm run build` e `grep -o '\.text-label{[^}]*}' .next/static/css/*.css` mostra `font-size:var(--text-label)` (utility gerada — só aparece após Task 4 usar a classe; nesta task conferir com uso temporário em `kit-demo.tsx` e reverter, ou adiar a conferência para Task 4 Step 4).
- [ ] **Step 5:** Commit `feat(ui): escala tipografica v3 como tokens (UI-FUND)`.

### Task 2: Catraca `test:ui` com baseline

**Files:**
- Create: `scripts/ui-ratchet.mjs`, `src/__tests__/ui/design-system-ratchet.test.ts`, `src/__tests__/ui/design-system-baseline.json`
- Modify: `package.json` (script `"test:ui": "vitest run src/__tests__/ui/design-system-ratchet.test.ts"`)

**Interfaces:**
- Produces: `scanRepo(root: string): Record<string, { 'UI-001': number; 'UI-002': number; 'UI-003': number; lines: number }>` e `countViolations(source: string): { 'UI-001': number; 'UI-002': number; 'UI-003': number }` exportados de `scripts/ui-ratchet.mjs`; CLI `node scripts/ui-ratchet.mjs --write` grava baseline ordenada por caminho (só arquivos com alguma contagem > 0 ou `lines > 400`).
- Regex: `UI-001` `/(?<![\w-])text-\[\d+(?:\.\d+)?px\]/g`; `UI-002` `/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g`; `UI-003` `/rounded(?:-[a-z]{1,2})?-\[\d+(?:\.\d+)?px\]/g`.

- [ ] **Step 1: Testes falhando** em `design-system-ratchet.test.ts`:
  - `countViolations('<p className="sm:text-[13px] text-[#907AD6] rounded-tl-[18px]">')` → `{ 'UI-001': 1, 'UI-002': 1, 'UI-003': 1 }`.
  - `countViolations('text-label rounded-card text-purple')` → zeros.
  - `it('UI-001..003 não crescem')`: para cada arquivo de `scanRepo`, contagem ≤ baseline (arquivo ausente na baseline ⇒ 0).
  - `it('UI-004 limite de 400 linhas')`: arquivo `.tsx` com `lines > 400` precisa estar na baseline e `lines ≤ baseline.lines`.
  - `it('UI-005 ganho travado')`: nenhuma contagem/linhas abaixo da baseline; mensagem `rode node scripts/ui-ratchet.mjs --write`.
- [ ] **Step 2:** `npm run test:ui` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `scripts/ui-ratchet.mjs` (fs recursivo, sem dependências novas) e gerar baseline com `--write`.
- [ ] **Step 4:** `npm run test:ui` PASS. Prova negativa: inserir `text-[13px]` num arquivo de feature → FAIL citando `UI-001` e o arquivo; reverter. Remover uma ocorrência → FAIL `UI-005`; reverter.
- [ ] **Step 5:** Commit `test(ui): catraca do design system UI-001..005 (DEC-031)`.

### Task 3: Prova visual local do kit

**Files:**
- Create: `playwright.visual.config.ts`, `tests/visual/kit.visual.ts`
- Modify: `package.json` (`"test:visual": "playwright test -c playwright.visual.config.ts"`), `.gitignore` se necessário (manter `tests/visual/**/*-snapshots/` versionado)

**Interfaces:**
- Config: `testDir: './tests/visual'`, `testMatch: '*.visual.ts'`, `webServer: { command: 'npx next dev -H 127.0.0.1 -p 3000', url: 'http://127.0.0.1:3000/dev/kit', reuseExistingServer: true }`, chromium, `expect.toHaveScreenshot: { maxDiffPixels: 0, animations: 'disabled' }`.

- [ ] **Step 1:** Teste `kit em <largura>` para `[320, 390, 1180]`: `goto('/dev/kit')`, `document.fonts.ready`, `emulateMedia({ reducedMotion: 'reduce' })`, `await expect(page).toHaveScreenshot(\`kit-${w}.png\`, { fullPage: true })`; e `axe` (`AxeBuilder`) sem violações `critical`/`serious`.
- [ ] **Step 2:** `npm run test:visual -- --update-snapshots` gera baseline **antes** de qualquer codemod; rodar de novo sem flag → PASS (estável). Se axe reprovar, registrar violações no handoff e marcar o caso como `test.fixme` com motivo — não corrigir visual nesta task.
- [ ] **Step 3:** Commit `test(ui): prova visual local do kit v3 (DEC-031)`.

### Task 4: Codemod de tipografia e raio por valor idêntico

**Files:**
- Create: `scripts/codemods/ui-tokens.mjs`
- Modify: arquivos varridos (resultado do codemod), `src/__tests__/ui/design-system-baseline.json`
- Test: `src/__tests__/ui/design-system-ratchet.test.ts` (casos do codemod)

**Interfaces:**
- Consumes: `TYPE_SCALE`, `RADIUS_SCALE` (Task 1); `scanRepo` (Task 2).
- Produces: `rewriteTokens(source: string): string` exportado.

- [ ] **Step 1: Testes falhando:** `rewriteTokens('sm:text-[12.5px] text-[9px] rounded-[18px] md:rounded-t-[24px] rounded-[14px]')` → `'sm:text-label text-[9px] rounded-card md:rounded-t-panel rounded-[14px]'`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar substituição por regex mantendo prefixos de variante e sufixos de lado (`t|b|l|r|tl|tr|bl|br|s|e`); CLI aplica em todos os arquivos da varredura.
- [ ] **Step 4:** Aplicar; `npx tsc --noEmit`, `npx vitest run`, `npm run test:visual` (0 pixels de diferença), `npm run build` + conferir CSS gerado de `.text-label` = `font-size:var(--text-label)` sem `line-height` fixo.
- [ ] **Step 5:** `node scripts/ui-ratchet.mjs --write`; `npm run test:ui` PASS; queda de `UI-001` ≥ 1.000 registrada.
- [ ] **Step 6:** Commit `refactor(ui): tipografia e raios por token de valor identico (UI-FUND)`.

### Task 5: Hex iguais a token

**Files:**
- Modify: arquivos com hex listados por `scanRepo` cujo valor (case-insensitive) existe em `:root` de `globals.css`; baseline.

- [ ] **Step 1:** Gerar lista hex→token lendo `:root` (`--ink #1A1C23`, `--purple #907AD6`, `--purple-d #7A62C7`, `--coral #F28482`, `--coral-d #E5605E`, `--green #2E9E6A`, `--amber #C9831A`, `--red #D64545`, `--purple-50 #F3F0FC`, `--ink-3 #8A8D96`, `--chart-seq-*` etc.).
- [ ] **Step 2:** Substituir: em classe Tailwind `x-[#HEX]` → `x-<token>`; em `style`/SVG → `'var(--<token>)'` (`stopColor` via `style`). Hex sem token permanece.
- [ ] **Step 3:** `tsc`, `vitest`, `test:visual` 0 diff; `--write` baseline; `test:ui` PASS.
- [ ] **Step 4:** Commit `refactor(ui): cores literais trocadas por tokens v3 (UI-FUND)`.

### Task 6: Código morto

**Files:**
- Delete: `src/components/config-drawer.tsx`, `src/components/servico-form.tsx`

- [ ] **Step 1:** `grep -rn "config-drawer\|servico-form\|ConfigDrawer\|ServicoForm" src tests` → só os próprios arquivos.
- [ ] **Step 2:** Remover; `tsc`, `vitest`, `build` PASS; `--write` baseline se constavam.
- [ ] **Step 3:** Commit `chore(ui): remover componentes sem uso`.

### Task 7: Documentação, fila e gates

**Files:**
- Modify: `docs/adr/README.md` (linha DEC-031, faixa `DEC-001..031`), `docs/Technical-Guidelines.md` (seção UI: escala, catraca, ficha), `AGENTS.md` (gate `npm run test:ui` no shutdown), `docs/execution/WORK-QUEUE.json` (tarefa `UI-FUND` `done` com evidências), `docs/execution/STATE.md`, `docs/execution/HANDOFF.md` (#072), `docs/specs/mvp-v3/ui/UI-STACK-V3.md` (nota: executor Opus por DEC-031).

- [ ] **Step 1:** Atualizar documentos; registrar limites (baseline visual só darwin/local; off-scale congelado; arquivos > 400 não divididos).
- [ ] **Step 2:** Rodar todos os gates de Global Constraints → PASS.
- [ ] **Step 3:** Commit `docs(ui): DEC-031, fila UI-FUND, estado e handoff`; push da branch e PR para `main`.
