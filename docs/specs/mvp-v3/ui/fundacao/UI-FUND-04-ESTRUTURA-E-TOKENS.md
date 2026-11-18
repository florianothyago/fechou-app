---
id: UI-FUND-04
status: done
date: 2026-11-17
updated: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-04 — Tokens, nomes e estrutura das áreas

> **Objetivo deste documento:** trocar valores soltos por tokens sem mudar nenhum pixel e reorganizar cada área do front-end na estrutura de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md), eliminando os ciclos e os imports internos entre áreas.

Depende de 01, 02 e 03. Executor: Claude Opus 5.5. É refatoração: a estrutura muda, comportamento e visual não.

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

Os tokens não definem `line-height`: a altura continua vindo de `leading-*` ou da herança, como hoje com `text-[Npx]`. Nenhum nome pode coincidir com cor (`--color-*`). Valores fora da escala (9, 9.5, 10, 10.5, 16, 18, 20, 24, 26, 28, 34, 36, 42, 44) ficam na catraca e só mudam por ficha com desvio aprovado, na fase de lapidação.

### A.2 Raios e cores

- `rounded*-[12|18|24|26|32px]` viram `rounded*-chip|card|panel|tile|hero`, preservando o prefixo de variante e o lado.
- Hex igual a um token de `:root` (comparação sem diferenciar maiúscula/minúscula, 6 dígitos): em classe vira utility (`text-purple-d`, `bg-coral-50`); em `style`/atributo SVG vira `var(--token)`. Hex com alfa (`/12`, `#RRGGBBAA`) ou sem token fica na catraca.

### A.3 Prova visual local

`playwright.visual.config.ts` + `tests/visual/*.visual.ts` contra `next dev` (`127.0.0.1:3000`), com:
- `/dev/kit` em 320, 390 e 1180 px;
- as capturas por papel de `auditoria-mvp` (AUD-TELAS), gravadas antes e comparadas depois, com dados de fixture fixos e o relógio congelado (`page.clock`) para não depender de "hoje".

`toHaveScreenshot` com `maxDiffPixels: 0`, `animations: 'disabled'`, `reducedMotion: 'reduce'`; script `test:visual`. A baseline (`darwin`) é gerada **antes** de qualquer codemod (troca automática de código). Fica fora do CI até existir baseline Linux.

### A.4 Codemod

`scripts/codemods/ui-tokens.mjs` com `rewriteTokens(source)`. Teste: `'sm:text-[12.5px] text-[9px] rounded-[18px] md:rounded-t-[24px] rounded-[14px]'` → `'sm:text-label text-[9px] rounded-card md:rounded-t-panel rounded-[14px]'`.

### Casos de borda — tokens

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| T1 | Elemento com `leading-*` + `text-[13px]` | Mesma altura de linha após a troca (prova por pixel) |
| T2 | `text-[13px]` dentro de SVG `<text className>` | Troca normal; pixel igual |
| T3 | Classe dentro de template string ou `cn()` condicional | Codemod troca; `tsc` e pixel iguais |
| T4 | `text-[12.50px]` ou `text-[ 13px ]` | Não troca (fora do padrão); fica na catraca |
| T5 | Hex em maiúscula/minúscula (`#907ad6`) | Troca igual a `#907AD6` |
| T6 | `bg-[#2E9E6A]/12` | Vira `bg-green/12` (mesma opacidade) |
| T7 | `stopColor="#7A62C7"` | Vira `style={{ stopColor: 'var(--purple-d)' }}`; pixel igual |
| T8 | Hex de token usado em `rgba()` ou degradê inline | Não troca automaticamente; lista no handoff para a lapidação |
| T9 | Token novo colide com utility existente (`text-body` × `text-base`) | Teste de tokens garante nomes únicos e sem colisão com cor |
| T10 | Diferença de 1 px numa captura | Para a etapa; investigar antes de seguir (nada de aumentar a tolerância) |

**Aceite A:** zero pixel de diferença em `/dev/kit` e nas capturas AUD-TELAS; E2E PASS; queda de UI-001 ≥ 1.000; CSS do build gera `.text-label{font-size:var(--text-label)}` sem `line-height` fixo; teste do codemod cobre T3–T7.

## Etapa B — Renomear áreas (só `git mv` + imports)

| De | Para |
| --- | --- |
| `src/features/fechamento` | `src/features/fechamento` |
| `src/features/clientes` | `src/features/clientes` |
| `src/features/financeiro` | `src/features/financeiro` |

Rotas (`src/app`), textos, chaves de cache (`qk`) e contratos HTTP não mudam.

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| R1 | Chave de `sessionStorage` com nome antigo (ex.: comando pendente de fechamento) | A chave **não muda**; comando pendente de antes do deploy continua recuperável |
| R2 | `vi.mock('@/features/financeiro/...')` em testes | Atualizado junto; nenhum mock aponta para caminho inexistente (o teste falharia em silêncio) |
| R3 | Caminho antigo citado em docs, specs ou E2E | Atualizado nos documentos vivos; arquivados ficam como estão |

**Aceite B:** `tsc`, `vitest`, E2E PASS; `rg "features/(closing|customers|finance)/" src tests` vazio; teste prova R1.

## Etapa C — Propriedade e ciclos

Ciclos atuais: `inicio ↔ gestora-mobile` (`inicio-page.tsx:10` ↔ `gestora-inicio.tsx:22-38`) e `agenda ↔ gestora-mobile` (`agenda-page.tsx:4`, `agenda-model.ts:1`, `grade-do-dia.tsx:12` ↔ `gestora-agenda.tsx:15-17`). Causa: `gestora-mobile` é a versão celular de Início e Agenda, mas mora numa área separada.

| Peça | Destino | Motivo |
| --- | --- | --- |
| `inicio/avatar.tsx` | `components/v3/avatar.tsx` | visual sem regra; usado por 9 áreas |
| genéricos de `inicio/hoje-model.ts` (`primeiroNome`, `plural`, `dataCurta`, `dataExtensa`, `somarDias`, `diasDaSemana`, `semanaCurta`, `minutosAgora`, `horaDe`) | `features/shared/formato/` | formatação pt-BR sem regra de negócio |
| o que é do dia em `hoje-model.ts`, `hoje-contract`, `use-hoje` | `agenda/model/`, `agenda/api/`, `agenda/hooks/` | a agenda celular também lê o dia; em `inicio` criaria `agenda → inicio` e reabriria o ciclo (decisão de Thyago, 2026-11-18) |
| `gestora-mobile/grade-contract.ts`, `use-grade.ts` | `agenda/api/`, `agenda/hooks/` | grade é conceito da agenda |
| `gestora-mobile/gestora-agenda.tsx` | `agenda/screens/agenda-celular.tsx` | mesma área em outra largura |
| `gestora-mobile/gestora-inicio.tsx` | `inicio/screens/inicio-celular.tsx` | idem |
| `gestora-mobile/aviso-computador.tsx` | `components/v3/aviso-computador.tsx` | visual; usado por cadastros e financeiro |
| `inicio/comandos-agenda.tsx` (`BotaoComando`, `useDesfazerNaoVeio`) | `agenda/hooks/` + `agenda/screens/` | comando da agenda; `BotaoComando` usa hook, então fica em `screens/` (UI-008) |
| `inicio/__tests__/apoio.tsx` | `tests/helpers/ui/apoio.tsx` | ajudante de teste |
| `src/features/gestora-mobile/` | removida | conteúdo redistribuído |

Grafo resultante, sem ciclo: `fechamento` ← `agenda` ← `inicio`; `profissional`, `financeiro` e `reserva` consomem `agenda`/`fechamento`/`inicio` só pela fachada.

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| G1 | Função "genérica" de `hoje-model` que depende de tipo do Início | Fica em `inicio/model`; só vai para `shared/formato` o que não importa tipo de área |
| G2 | Fuso em funções de data movidas | Mesma assinatura e mesmo resultado; testes existentes de data seguem passando sem alteração de expectativa |
| G3 | Ciclo novo descoberto ao mover | UI-007 acusa; resolver pela tabela de propriedade, nunca por exceção |
| G4 | `profissional` usando painel interno da agenda (`painel-marcar`) | Passa a importar pela fachada de `agenda`; o painel entra no `index.ts` com export explícito |

**Aceite C:** UI-007 absoluta (zero ciclos); UI-006 em zero nas áreas tocadas; `src/features/gestora-mobile` não existe.

## Etapa D — Estrutura interna, uma área por fatia

Ordem (das áreas de que outras dependem para as que só consomem): `fechamento` → `agenda` → `inicio` → `profissional` → `financeiro` → `clientes` → `cadastros` → `configuracoes` → `reserva` → `onboarding` → `shell`.

Cada fatia:
1. Registra no handoff o mapa arquivo atual → `api/ model/ hooks/ screens/ components/`.
2. Faz `git mv` primeiro (commit só de movimento) e depois ajusta os imports, para o Git manter o histórico.
3. Atualiza a fachada `index.ts` com exports explícitos e troca os imports das outras áreas para a fachada.
4. Divide arquivos acima de 400 linhas **só quando houver um corte por responsabilidade** (ex.: `closing-flow.tsx` em seleção de itens, divisão financeira, pagamento e confirmação). Sem corte natural, o arquivo fica na baseline com justificativa.
5. Roda `vitest` da área, `tsc`, `test:ui`, `test:visual` e o E2E da jornada da área.

Arquivos acima de 400 linhas hoje: `closing-flow` 1.148, `onboarding-gestora` 985, `reserva-publica` 954, `clientes-celular` 865, `inicio-profissional` 574, `gestora-agenda` 565, `detalhe-atendimento` 535, `painel-profissional` 505, `minha-reserva` 502, `folhas` 490, `gestora-inicio` 477, `secao-escala` 466, `aba-repasses` 458, `convite-aceite` 455, `financeiro-dia` 440, `painel-servico` 411. `aba-visao-geral` (1.365) é tratada em 03.

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| D1 | Dividir componente com estado compartilhado (ex.: `closing-flow` com 29 `useState`) | Estado sobe para um hook da área (`hooks/use-fechamento.ts`) ou reducer; as peças recebem props; recuperação de comando (`command-intent`) intacta e provada pelo E2E `closing-recovery` |
| D2 | Hook de dados usado por `components/` | Sobe para `screens/` e desce por props (UI-008) |
| D3 | `screens/` com `fetch` | Vai para `api/` + `hooks/` |
| D4 | Export usado só em teste | Não entra na fachada; o teste importa o caminho interno da própria área |
| D5 | Fatia parcialmente feita (sessão interrompida) | Cada fatia termina com gates verdes e commit; nunca deixar área meio movida entre sessões |
| D6 | Comportamento diferente notado durante a refatoração (bug) | Não corrigir na mesma fatia; registrar no handoff e virar tarefa própria |

**Aceite D (por área):** estrutura de 01 aplicada; UI-006 e UI-008 em zero na área; jornada E2E da área PASS; nenhuma diferença visual (`test:visual`).

## Fim da spec

- `test:ui`: UI-006, UI-007 e UI-008 em zero; UI-001..003 só com valores fora da escala e hex decorativo; números finais no handoff.
- `docs/execution/WORK-QUEUE.json` com `UI-FUND-04` `done` e evidências; STATE/HANDOFF atualizados.

## Depois desta spec: lapidação

A lapidação visual começa só aqui, tela por tela, com ficha (UI-FUND-01 §4) e o lab como referência. Ela trata: valores fora da escala, hex decorativo (T8), fidelidade ao lab (`STATUS-TELAS.md` refeito com as capturas novas), estados de UX-04/05 e QA-15, e as telas pendentes (sub-visões do Financeiro, Mensagens).

## Não escopo

Mudança visual, ajuste de valores fora da escala, baseline visual Linux/CI, telas novas.
