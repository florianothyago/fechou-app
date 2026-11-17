---
id: UI-FUND-04
status: specified
date: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-04 — Tokens, nomes e estrutura das áreas

> **Objetivo deste documento:** trocar valores soltos por tokens sem mudar pixel e reorganizar cada área do front-end na estrutura de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md), eliminando os ciclos e os imports internos entre áreas.

Depende de 01, 02 e 03. Executor: Claude Opus 5.5. Refatoração: estrutura muda, comportamento e visual não.

## Etapa A — Tokens com prova por pixel

### A.1 Escala tipográfica (`@theme static` em `src/app/globals.css`)

A escala dá nome aos tamanhos que o lab já usa ([`lab/v3.css`](../../../../prototypes/ui-exploration-20261028/lab/v3.css)). Por isso a troca por valor igual não muda nenhum pixel.

| Token | Valor | Papel no lab |
| --- | --- | --- |
| `--text-micro` | 11px | contador em pílula, legenda de barra |
| `--text-caption` | 11.5px | subtítulo de tile (`.t-s`), selo |
| `--text-meta` | 12px | texto secundário de linha |
| `--text-label` | 12.5px | eyebrow, rótulo de tile, link de seção |
| `--text-body-sm` | 13px | botão pequeno, aviso |
| `--text-body` | 13.5px | nome em linha, parágrafo de folha |
| `--text-body-lg` | 14px | corpo de formulário e listas largas |
| `--text-button` | 14.5px | botão principal |
| `--text-title-sm` | 15px | título de cartão |
| `--text-title` | 17px | cabeçalho de seção |
| `--text-title-lg` | 19px | título de folha |
| `--text-heading` | 22px | título de página |
| `--text-display-sm` | 30px | valor de tile |
| `--text-display` | 32px | saudação |
| `--text-display-lg` | 40px | título grande |
| `--text-hero` | 46px | valor de destaque |

Os tokens não definem `line-height`: a altura continua vindo de `leading-*` ou da herança, como acontece hoje com `text-[Npx]`. Nenhum nome pode coincidir com cor (`--color-*`). Valores fora da escala (9, 9.5, 10, 10.5, 16, 18, 20, 24, 26, 28, 34, 36, 42, 44) ficam na catraca e só mudam por ficha com desvio aprovado.

### A.2 Raios e cores

- `rounded*-[12|18|24|26|32px]` viram `rounded*-chip|card|panel|tile|hero`, preservando prefixo de variante e lado.
- Hex igual a um token de `:root`: em classe vira utility (`text-purple-d`); em `style`/SVG vira `var(--token)`. Hex sem token fica na catraca.

### A.3 Prova visual local

`playwright.visual.config.ts` + `tests/visual/kit.visual.ts` contra `next dev` (`127.0.0.1:3000/dev/kit`), larguras 320/390/1180, `toHaveScreenshot` com `maxDiffPixels: 0`, `animations: 'disabled'`, `reducedMotion: 'reduce'`; script `test:visual`. A baseline (`darwin`) é gerada **antes** de qualquer codemod (troca automática de código). Fica fora do CI até existir baseline Linux.

### A.4 Codemod

`scripts/codemods/ui-tokens.mjs` com `rewriteTokens(source)`. Teste: `'sm:text-[12.5px] text-[9px] rounded-[18px] md:rounded-t-[24px] rounded-[14px]'` → `'sm:text-label text-[9px] rounded-card md:rounded-t-panel rounded-[14px]'`.

**Aceite A:** `/dev/kit` com 0 pixel de diferença nas três larguras; E2E PASS; queda de UI-001 ≥ 1.000; CSS do build gera `.text-label{font-size:var(--text-label)}` sem `line-height` fixo.

## Etapa B — Renomear áreas (só `git mv` + imports)

| De | Para |
| --- | --- |
| `src/features/closing` | `src/features/fechamento` |
| `src/features/customers` | `src/features/clientes` |
| `src/features/finance` | `src/features/financeiro` |

Rotas (`src/app`), textos e contratos HTTP não mudam. **Aceite B:** `tsc`, `vitest`, E2E PASS; `rg "features/(closing|customers|finance)/"` vazio.

## Etapa C — Propriedade e ciclos

Ciclos atuais: `inicio ↔ gestora-mobile` (`inicio-page.tsx:10` ↔ `gestora-inicio.tsx:22-38`) e `agenda ↔ gestora-mobile` (`agenda-page.tsx:4`, `agenda-model.ts:1`, `grade-do-dia.tsx:12` ↔ `gestora-agenda.tsx:15-17`). Causa: `gestora-mobile` é a versão celular de Início e Agenda, mas mora numa área separada.

| Peça | Destino | Motivo |
| --- | --- | --- |
| `inicio/avatar.tsx` | `components/v3/avatar.tsx` | visual sem regra; usado por 9 áreas |
| genéricos de `inicio/hoje-model.ts` (`primeiroNome`, `plural`, `dataCurta`, `dataExtensa`, `somarDias`, `diasDaSemana`, `semanaCurta`, `minutosAgora`, `horaDe`) | `features/shared/formato/` | formatação pt-BR sem regra de negócio |
| o que é do dia em `hoje-model.ts` | `inicio/model/` | conceito do Início |
| `gestora-mobile/grade-contract.ts`, `use-grade.ts` | `agenda/api/`, `agenda/hooks/` | grade é conceito da agenda |
| `gestora-mobile/gestora-agenda.tsx` | `agenda/screens/agenda-celular.tsx` | mesma área em outra largura |
| `gestora-mobile/gestora-inicio.tsx` | `inicio/screens/inicio-celular.tsx` | idem |
| `gestora-mobile/aviso-computador.tsx` | `components/v3/aviso-computador.tsx` | visual; usado por cadastros e financeiro |
| `inicio/comandos-agenda.tsx` (`BotaoComando`, `useDesfazerNaoVeio`) | `agenda/hooks/` + `agenda/components/` | comando da agenda |
| `inicio/__tests__/apoio.tsx` | `tests/helpers/ui/apoio.tsx` | ajudante de teste |
| `src/features/gestora-mobile/` | removida | conteúdo redistribuído |

Grafo resultante, sem ciclo: `fechamento` ← `agenda` ← `inicio`; `profissional`, `financeiro` e `reserva` dependem de `agenda`/`fechamento`/`inicio` só pela fachada.

**Aceite C:** UI-007 passa a ser absoluta (zero ciclos); UI-006 cai a zero nas áreas tocadas.

## Etapa D — Estrutura interna, uma área por fatia

Ordem (das áreas de que outras dependem para as que só consomem): `fechamento` → `agenda` → `inicio` → `profissional` → `financeiro` → `clientes` → `cadastros` → `configuracoes` → `reserva` → `onboarding` → `shell`.

Cada fatia:
1. Registra no handoff o mapa arquivo atual → `api/ model/ hooks/ screens/ components/`.
2. Faz `git mv` primeiro (commit só de movimento) e depois ajusta os imports, para o Git mostrar o histórico.
3. Atualiza a fachada `index.ts` com exports explícitos e troca os imports das outras áreas para a fachada.
4. Divide arquivos acima de 400 linhas **só quando a divisão seguir uma responsabilidade** (ex.: `closing-flow.tsx` em seleção de itens, divisão financeira, pagamento e confirmação). Se não houver corte natural, o arquivo fica na baseline com justificativa.
5. Roda `vitest` da área, `tsc`, `test:ui`, `test:visual` e o E2E da jornada da área.

Arquivos acima de 400 linhas hoje: `onboarding-gestora` 985, `reserva-publica` 954, `clientes-celular` 865, `inicio-profissional` 574, `gestora-agenda` 565, `detalhe-atendimento` 535, `painel-profissional` 505, `minha-reserva` 502, `folhas` 490, `gestora-inicio` 477, `secao-escala` 466, `aba-repasses` 458, `convite-aceite` 455, `financeiro-dia` 440, `painel-servico` 411. `closing-flow` 1.148 e `aba-visao-geral` 1.365 (esta tratada em 03).

**Aceite D (por área):** estrutura de 01 aplicada; UI-006 e UI-008 em zero na área; jornada E2E da área PASS; nenhuma mudança visual (`test:visual` + capturas de `auditoria-mvp` comparadas).

## Fim da spec

- `test:ui`: UI-006, UI-007 e UI-008 em zero; UI-001..003 só com valores fora da escala e hex decorativo; números finais no handoff.
- `docs/execution/WORK-QUEUE.json` com `UI-FUND-04` `done` e evidências; STATE/HANDOFF atualizados.

## Não escopo

Mudança visual, ajuste de valores fora da escala, baseline visual Linux/CI, telas novas (Mensagens, sub-visões do Financeiro).
