---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../../execution/README.md).

# DEP-A — Inventário e Triagem de Dependências e Advisories

**Data:** 2026-10-27
**Base auditada:** `60c537e` (pós-Marco 6, a partir do snapshot baseline `ee09ad4`)
**Comando de referência:** `npm audit --omit=dev --json`
**Classificação:** Grafo de advisories de dependências (`dependency advisory graph`), avaliado contra importações reais, configuração do `next.config.ts` e superfície de execução do Fechou.

---

## 1. Resumo Executivo

A reexecução de `npm audit --omit=dev --json` em `2026-10-27` reportou **11 pacotes sinalizados** no grafo de produção (`1 crítico`, `9 altos`, `1 moderado`, `0 baixos`), distribuídos em **503 dependências de produção** (`1042` totais no lockfile):

| Severidade | Quantidade | Pacotes no Grafo (`--omit=dev`) |
| --- | ---: | --- |
| **Critical** | 1 | `next` (`16.3.0`) |
| **High** | 9 | `zod` (`4.4.3`), `sharp` (`0.35.3`), `@mdxeditor/editor` (`3.55.0`), `js-yaml` (`4.3.1`), `nanoid` (`3.3.17`), `source-map-js` (`1.2.1`), `prisma` (`6.19.3`), `@prisma/config` (`6.19.3`), `deepmerge-ts` (`7.1.5`) |
| **Moderate** | 1 | `baseline-browser-mapping` (`2.10.42`) |
| **Total** | **11** | — |

---

## 2. Triagem Detalhada por Pacote, Importação e Alcance Real

### 2.1. Exposição Runtime Direta (Prioridade 1 em `DEP-B`)

#### 1. `next` (`16.3.0` instalado; range afetado `16.0.0 - 16.4.0`) — **CRITICAL**
- **Tipo de dependência:** Direta (`dependencies.next: "^16.1.1"`).
- **Uso no código:** Framework principal HTTP/SSR/App Router (`src/app/**`, `src/middleware.ts`, `next.config.ts` com `output: "standalone"`). Não há importações de `next/image` nem `next/og` em `src/**`, nem uso de `'use cache'` ou Server Actions (todas as mutações passam por Route Handlers REST em `src/app/api/**/route.ts`).
- **Advisories reportados:**
  - `GHSA-p293-qw3h-jr36` (Critical — RCE não autenticado em servidores Windows; o ambiente alvo e o CI rodam Linux/macOS, mas o pacote de runtime precisa estar fora da faixa vulnerável).
  - `GHSA-2xp9-vwfh-vxw4`, `GHSA-2464-fhr4-w9xw`, `GHSA-cjq9-62q9-8jv4` (Critical/High — Image Optimization API com AVIF/SVG e SSRF; superfície `GET /_next/image` do servidor Next).
  - `GHSA-vcvr-r3jv-pc5j` (Critical — `next/og` `ImageResponse`; não importado em `src/**`).
  - `GHSA-673q-mjm6-r5xr`, `GHSA-3w37-wq28-93x7`, `GHSA-h694-7cp9-m8p3` (`use cache`; diretiva não utilizada no Fechou).
  - `GHSA-4jqv-mc3x-m676`, `GHSA-mcj8-r9mp-w47p` (High — Cache poisoning SSG/ISR em aplicações self-hosted).
  - `GHSA-p3m5-59mp-jv5r` (High — DoS em App Router Server Actions).
  - `GHSA-f87g-xv8r-7p7x` (Moderate — metadata image routes via `dynamicParams`).
  - `GHSA-39w2-rjm5-chcv` (Low — dev server MCP endpoint).
- **Classificação de exposição:** **Runtime HTTP ativo.** Embora vários vetores específicos (`next/og`, `use cache`, Windows host) não sejam usados pelo Fechou, os vetores de App Router, self-hosted caching e `/_next/image` estão no binário de produção.
- **Ação recomendada para `DEP-B`:** Atualizar `next` e `eslint-config-next` para release compatível `>=16.4.1` (dentro da major 16), preservando React 19 e Node 22.

#### 2. `zod` (`4.4.3` instalado; range afetado `<4.6.6`) — **HIGH**
- **Tipo de dependência:** Direta (`dependencies.zod: "^4.0.2"`).
- **Uso no código:** Validação de payloads HTTP e contratos de clientes em `src/features/**/clients/*.ts` e rotas de API (`src/app/api/**`).
- **Advisory:** `GHSA-mrhx-c7xc-m3w5` — *Zod can exhaust memory while validating oversized constrained collections* (`CWE-770`, CVSS 7.5).
- **Classificação de exposição:** **Runtime HTTP/cliente ativo.** Payloads JSON recebidos pelas rotas passam por schemas Zod.
- **Ação recomendada para `DEP-B`:** Atualizar `zod` para `>=4.6.6` (patch/minor sem quebra de API na linha v4).

#### 3. `sharp` (`0.35.3` instalado; range afetado `<=0.35.5-rc.1`) — **HIGH**
- **Tipo de dependência:** Direta (`dependencies.sharp: "^0.35.3"`) e opcional do `next`.
- **Uso no código:** Nenhum import direto em `src/**` ou `scripts/**` (`grep` retornou apenas `package.json:100`); carregado pelo servidor `next` para otimização de imagens.
- **Advisories:**
  - `GHSA-rgj7-g3m4-5g8c` — *Vulnerabilities in libheif* (`<0.35.4`).
  - `GHSA-wq5f-xc86-pv6w` — *Vulnerability in librsvg dependency CVE-2026-96889* (`<0.35.5`).
- **Classificação de exposição:** **Runtime indireto (Next.js standalone).**
- **Ação recomendada para `DEP-B`:** Atualizar `sharp` para `>=0.35.5`, preservando as entradas opcionais multi-plataforma (`darwin-arm64`, `linux-x64`, `linux-arm64`, musl) no `package-lock.json` para não quebrar `npm ci` no GitHub Actions.

---

### 2.2. Dependência Direta Não Utilizada em Runtime (Candidata a Remoção Limpa em `DEP-B`)

#### 4. `@mdxeditor/editor` (`3.55.0` instalado; range afetado `<=4.2.4`) — **HIGH**
- **Tipo de dependência:** Direta (`dependencies["@mdxeditor/editor"]: "^3.39.1"`).
- **Uso no código:** **Zero imports** em `src/**`, `scripts/**`, `tests/**` ou `prisma/**`. Herdada de template inicial.
- **Advisory:** Sinalizado por depender transitivamente de `js-yaml@4.3.1` (`GHSA-2883-xcg3-v3hh`).
- **Classificação de exposição:** **Não alcançável em runtime ou build**, mas infla `node_modules` de produção e puxa `js-yaml` para o escopo `--omit=dev`.
- **Ação recomendada para `DEP-B`:** Remover `@mdxeditor/editor` de `dependencies` (menor risco que upgrade major para `4.3.4`, conforme diretriz `OPS-01`) e atualizar override de `js-yaml` para `>=4.3.2`.

#### 5. `js-yaml` (`4.3.1` instalado; range afetado `4.0.0 - 4.3.1`) — **HIGH**
- **Tipo de dependência:** Transitiva via `@mdxeditor/editor` (prod) e `@eslint/eslintrc` (dev), fixada em `overrides["js-yaml"]: "^4.3.1"`.
- **Uso no código:** Zero imports em `src/**` ou `scripts/**`.
- **Advisory:** `GHSA-2883-xcg3-v3hh` — *maxTotalMergeKeys does not limit CPU use for empty merge sources* (`>=4.0.0 <4.3.2`, CVSS 7.5).
- **Classificação de exposição:** **Ferramenta / dependência transitiva de pacote não usado.**
- **Ação recomendada para `DEP-B`:** Atualizar `overrides["js-yaml"]` para `"^4.3.2"` (e remover `@mdxeditor/editor`), eliminando o achado tanto em prod quanto em dev.

---

### 2.3. Dependências Transitivas de CSS / Build / Ferramentas

#### 6. `nanoid` (`3.3.17` instalado; range afetado `<3.3.18`) — **HIGH**
- **Tipo de dependência:** Transitiva via `@tailwindcss/postcss -> postcss@8.5.23 -> nanoid@3.3.17`.
- **Uso no código:** Zero imports diretos em `src/**` (o Fechou usa `crypto.randomUUID()` nativo do Node/Web Crypto).
- **Advisory:** `GHSA-2v37-7h3g-55p8` — *custom generators can loop indefinitely when size is zero* (`<3.3.18`).
- **Classificação de exposição:** **Build-time CSS (PostCSS).**
- **Ação recomendada para `DEP-B`:** Atualizar `nanoid` no lockfile para `>=3.3.18` (via resolução/override compatível `^3.3.18`).

#### 7. `source-map-js` (`1.2.1` instalado; range afetado `1.0.0 - 1.2.1`) — **HIGH**
- **Tipo de dependência:** Transitiva via `@tailwindcss/postcss` (`postcss`, `@tailwindcss/node`), `@vitest/coverage-v8` (`magicast`) e `jsdom` (`css-tree`).
- **Uso no código:** Zero imports em `src/**` ou `scripts/**`.
- **Advisory:** `GHSA-68fv-2mgg-jv7q` — *event-loop denial of service through indexed source-map section offsets* (`>=1.0.0 <1.2.2`).
- **Classificação de exposição:** **Build-time e suíte de testes.** Não processa source maps enviados por usuários no servidor de produção.
- **Ação recomendada para `DEP-B`:** Atualizar para `>=1.2.2` no lockfile/overrides.

#### 8. `baseline-browser-mapping` (`2.10.42` instalado; range afetado `>=2.0.0 <2.11.0`) — **MODERATE**
- **Tipo de dependência:** Transitiva via `next@16.3.0` e `eslint-config-next -> browserslist`.
- **Uso no código:** Zero imports em `src/**`. Usada apenas em compilação/linting de targets de navegador.
- **Advisory:** `GHSA-w5vr-8v7q-w6rv` — *process termination on invalid input causes denial of service*.
- **Classificação de exposição:** **Build-time / Linting.**
- **Ação recomendada para `DEP-B`:** Resolvida ao atualizar `next` e/ou fixar `baseline-browser-mapping` `>=2.11.0`.

---

### 2.4. CLI de Banco de Dados em `dependencies` vs Runtime (`prisma` / `@prisma/config` / `deepmerge-ts`)

#### 9, 10 e 11. `prisma` (`6.19.3`), `@prisma/config` (`6.19.3`) e `deepmerge-ts` (`7.1.5`) — **HIGH**
- **Tipo de dependência:** `prisma` está declarada em `dependencies` (`"^6.11.1"`), puxando `@prisma/config@6.19.3 -> deepmerge-ts@7.1.5`. Já o cliente de runtime `@prisma/client` (`6.19.3`) **não** depende de `@prisma/config` nem de `deepmerge-ts` e **não** possui advisory.
- **Uso no código:** O runtime (`src/lib/db.ts` e `src/modules/*/infrastructure/**`) importa exclusivamente `@prisma/client`. A CLI `prisma` é usada apenas em scripts de migração/geração (`db:generate`, `db:migrate:deploy`).
- **Advisory raiz:** `GHSA-ggr8-5vv4-36mx` em `deepmerge-ts <8.0.0` (*stack exhaustion when merging recursive object graphs*), usado por `@prisma/config` ao carregar arquivos locais confiáveis `prisma.config.ts` (que o Fechou sequer utiliza, pois usa `prisma/schema.prisma` padrão).
- **Restrição explícita de `OPS-01`:** *"Preservar Node 22 de CI e compatibilidade do ambiente local, npm10 e versão de Prisma Client/schema. Sem `npm audit fix --force` indiscriminado ou major do Prisma como atalho."*
- **Classificação de exposição:** **Apenas CLI/ferramenta local e CI (não carregada pelo servidor Next.js em runtime, e sem entrada externa não confiável).**
- **Ação recomendada para `DEP-B`:** Avaliar em `DEP-B` mover a CLI `prisma` para `devDependencies` (para que `npm audit --omit=dev` reflita apenas o runtime real `@prisma/client`) ou aplicar override seguro se compatível com CJS/ESM de `@prisma/config`, sem fazer upgrade major do Prisma (`7.x`/`8.x`) e documentando qualquer residual de CLI conforme `AC-OPS1.2`.

---

## 3. Matriz de Ação Consolidada para `DEP-B`

| Grupo | Pacotes Alvo | Ação Planejada em `DEP-B` | Risco de Regressão |
| --- | --- | --- | --- |
| **G1 — Remoção e Overrides de Utilitários** | `@mdxeditor/editor`, `js-yaml`, `nanoid`, `source-map-js`, `baseline-browser-mapping` | Remover `@mdxeditor/editor` (0 imports); atualizar overrides para versões corrigidas (`js-yaml >=4.3.2`, `nanoid >=3.3.18`, `source-map-js >=1.2.2`, `baseline-browser-mapping >=2.11.0`) | Muito baixo |
| **G2 — Validação e Imagens** | `zod`, `sharp` | Atualizar `zod` para `>=4.6.6` e `sharp` para `>=0.35.5` preservando opcionais multi-OS no lockfile | Baixo |
| **G3 — Framework Next.js** | `next`, `eslint-config-next` | Atualizar `next` e `eslint-config-next` para patch/minor `>=16.4.1` compatível com React 19 | Médio (validar `npm run build`, `lint` e E2E) |
| **G4 — Prisma CLI Scope** | `prisma`, `@prisma/config`, `deepmerge-ts` | Preservar `@prisma/client@6.19.3` sem major upgrade; mover `prisma` CLI para `devDependencies` (ou isolar `deepmerge-ts`) mantendo scripts de migração funcionais em CI | Baixo |
