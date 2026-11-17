---
id: UI-FUND
status: specified
date: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND — Fundação do design system e padrões entre telas

> **Objetivo deste documento:** transformar o design system v3 (`DEC-028`) de convenção em regra verificada por teste, para que telas novas, manutenção e features saiam coerentes entre si, sem depender de qual agente ou modelo executou.

Decisão de método: [DEC-031](../../../adr/DEC-031-Metodo-de-Telas-Catraca-Ficha-e-Prova.md). Fonte visual: [lab v3](../../../prototypes/ui-exploration-20261028/lab/v3.css) e [UI-00D](UI-00D-DESIGN-SYSTEM-V3.md). Executor: Claude Opus 5.5 (Thyago, 2026-11-17).

## Diagnóstico de partida (main `50d21eb`, 2026-11-17)

| Medida | Valor | Efeito |
| --- | --- | --- |
| `text-[Npx]` em `src/` | 1.198 usos, ~30 tamanhos distintos | Tipografia sem escala nomeada; cada tela escolhe o seu meio-pixel |
| Hex literal em `src/features` + `src/components/v3` | 26 arquivos; `#907AD6` 29× mesmo existindo `--purple` | Mudança de marca não propaga |
| `rounded-[Npx]` | ~190 usos; tokens `chip/card/panel/tile/hero` existem e quase não são usados | Raios divergentes |
| Arquivos de tela > 400 linhas | `aba-visao-geral.tsx` 1.365, `closing-flow.tsx` 1.148, `onboarding-gestora.tsx` 985 e outros | Manutenção cara; risco de regressão |
| Código sem uso | `src/components/config-drawer.tsx` (902 linhas), `src/components/servico-form.tsx` | Confunde e pode ser copiado |

O próprio lab usa meios-pixels (12.5, 13.5, 11.5) com papéis estáveis. A escala abaixo **nomeia os tamanhos do lab**, por isso migrar valores iguais não muda nenhum pixel.

## Contrato

### Escala tipográfica (`@theme static` em `src/app/globals.css`)

| Token | Valor | Papel no lab (`v3.css`) |
| --- | --- | --- |
| `--text-micro` | 11px | contador em pílula, legenda de barra |
| `--text-caption` | 11.5px | subtítulo de tile (`.t-s`), selo, rótulo de célula |
| `--text-meta` | 12px | texto secundário de linha (`.s`), legenda |
| `--text-label` | 12.5px | eyebrow, rótulo de tile (`.t-l`), link de seção |
| `--text-body-sm` | 13px | botão pequeno, aviso, citação |
| `--text-body` | 13.5px | nome em linha, parágrafo de folha |
| `--text-body-lg` | 14px | corpo de formulário e listas largas |
| `--text-button` | 14.5px | botão principal (`.pbtn`) |
| `--text-title-sm` | 15px | título de cartão de sugestão |
| `--text-title` | 17px | cabeçalho de seção (`.sh h2`) |
| `--text-title-lg` | 19px | título de folha (`.bs h3`) |
| `--text-heading` | 22px | título de página (`.ttl`) |
| `--text-display-sm` | 30px | valor de tile (`.t-v`) |
| `--text-display` | 32px | saudação (`.greet`) |
| `--text-display-lg` | 40px | título do kit |
| `--text-hero` | 46px | valor de destaque (`.hero3 .t-v`) |

Tokens não definem `line-height`; a altura de linha continua vindo de `leading-*` ou herança, como hoje com `text-[Npx]`. Valores fora da escala (9, 9.5, 10, 10.5, 16, 18, 20, 24, 26, 28, 34, 36, 42, 44) ficam congelados na catraca e só mudam por ficha de tela com desvio aprovado.

### Cores e raios

- Hex igual a token existente em `:root` é substituído pelo token (`text-purple`, `bg-coral-50`, `var(--purple)` em `style`/SVG). Hex decorativo sem token (avatares, ilustrações, degradês de foto) fica congelado e é decidido por ficha.
- `rounded-[12px|18px|24px|26px|32px]` viram `rounded-chip|card|panel|tile|hero`. Outros raios ficam congelados.

### Catraca visual (`npm run test:ui`)

Teste Vitest que varre `src/features/**`, `src/components/v3/**` e `src/app/**` (`.ts`/`.tsx`, exceto testes) e compara com `src/__tests__/ui/design-system-baseline.json`:

| Regra | Conta por arquivo | Falha quando |
| --- | --- | --- |
| `UI-001` | `text-[<n>px]` | contagem do arquivo > baseline, ou arquivo novo com contagem > 0 |
| `UI-002` | hex `#RRGGBB`/`#RGB` literal | idem |
| `UI-003` | `rounded*-[<n>px]` | idem |
| `UI-004` | linhas do arquivo `.tsx` > 400 | arquivo fora da baseline passa de 400, ou arquivo da baseline cresce |
| `UI-005` | — | contagem caiu e a baseline não foi atualizada (trava o ganho) |

`node scripts/ui-ratchet.mjs --write` regrava a baseline; o diff da baseline no PR é a prova do que melhorou. `src/components/ui/**` (shadcn) fica fora da varredura.

### Ficha de tela

Toda tela nova ou alterada tem ficha em `docs/specs/mvp-v3/ui/fichas/<id>.md` a partir do [modelo](FICHA-TELA-TEMPLATE.md), com referência do lab, estados, papéis, contrato de API, desvios aprovados e provas. A tela só está pronta com a ficha comprovada.

### Prova visual local (`npm run test:visual`)

Playwright com `playwright.visual.config.ts` contra `next dev` em `127.0.0.1:3000`, comparando `/dev/kit` em 320, 390 e 1180 px com `toHaveScreenshot` e axe sem violações críticas/sérias. Baselines `darwin` versionadas. Fora do CI até existir baseline Linux; limite registrado.

## Aceite

- AC-F1: tokens da escala geram utilities `text-<token>` com o valor exato (teste de tokens + CSS do build).
- AC-F2: `npm run test:ui` verde; baseline versionada; teste negativo prova que um `text-[13px]` novo reprova.
- AC-F3: migração por valor igual reduz `UI-001` em ≥ 1.000 usos e `UI-002` em todos os hex iguais a token, com `/dev/kit` pixel-idêntico antes/depois nas três larguras.
- AC-F4: `config-drawer.tsx` e `servico-form.tsx` removidos sem quebra.
- AC-F5: gates `test:arch`, `vitest`, `tsc`, `lint`, `build`, `check:plan` PASS; DEC-031, Technical-Guidelines, AGENTS (gate `test:ui`), STATE, HANDOFF e fila atualizados.

## Não escopo

Quebrar arquivos grandes (fica para a ficha de cada tela), redesenho, snapping de valores fora da escala, baseline visual Linux/CI, telas pendentes (Financeiro Visão geral, Mensagens).
