---
id: UI-FUND-01
status: specified
date: 2026-11-17
updated: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-01 — Metodologia do front-end

> **Objetivo deste documento:** fixar como uma área do front-end é organizada, quem é dono de cada peça e quais regras o teste verifica, para que telas novas e manutenção tenham custo previsível.

Origem: [README](README.md), [DEC-031](../../../../adr/DEC-031-Metodo-de-Telas-Catraca-Ficha-e-Prova.md), [DEC-024](../../../../adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md) (mesmo princípio no backend).

## 1. Estrutura de uma área

```
src/features/<area>/            nome em português, igual ao vocabulário do negócio
  index.ts                      fachada: exports nomeados e explícitos, sem `export *`
  api/                          chamada HTTP + schema zod; único lugar com URL de API
  model/                        funções puras (formatação, agregação, derivação); sem React
  hooks/                        use-<x>: leitura (TanStack Query/useLiveQuery) e comando (useCommandController)
  screens/                      telas: compõem hooks + components; sem fetch e sem URL de API
  components/                   peças visuais: props entram, JSX sai; sem hooks de dados
  __tests__/                    testes da área
```

Uma área pequena pode omitir pastas vazias. Uma sub-área grande (ex.: `financeiro/visao-geral`) repete a mesma estrutura dentro de si e tem a própria fachada.

| Camada | Pode importar | Não pode importar |
| --- | --- | --- |
| `api/` | `shared/http`, `zod` | React, `hooks/`, `screens/`, `components/` |
| `model/` | tipos de `api/`, `shared/formato` | React, `hooks/`, `screens/`, `components/` |
| `hooks/` | `api/`, `model/`, `shared/{query,live,commands,http}` | `screens/`, `components/` |
| `components/` | `model/`, `components/v3`, `components/ui`, `import type` de `api/` | valores de `api/`, `hooks/`, `shared/{query,live,commands,http}` |
| `screens/` | tudo acima na própria área; outras áreas só pela fachada | `fetch(`, literal `'/api/` |

`src/app/**/page.tsx` importa só fachadas e devolve a tela, sem lógica.

Estado local de interface (`useState` de aba aberta, campo digitado) pode ficar em `components/`. O que vem do servidor, não.

## 2. Propriedade das peças (UI-008)

A pergunta é **qual responsabilidade a peça tem e quem é o dono dela**. Não importa quantas áreas a usam.

| Tipo de peça | Dono | Exemplo atual |
| --- | --- | --- |
| Visual sem regra de negócio | `src/components/v3` | `inicio/avatar.tsx` |
| Formatação genérica pt-BR (data, plural, nome) | `src/features/shared/formato` | `primeiroNome`, `plural`, `dataExtensa` de `inicio/hoje-model.ts` |
| Conceito de negócio | área do conceito, exposto pela fachada | grade da agenda (`gestora-mobile/grade-contract.ts`) é de `agenda` |
| Infraestrutura de dados no cliente | `src/features/shared/{http,query,live,commands}` | já existe |
| Ajudante de teste | `tests/helpers/ui/` | `inicio/__tests__/apoio.tsx` |

Uma peça só vai para `shared` se não tiver regra de negócio de nenhuma área. Regra de negócio fica na área dona, mesmo que outras a usem.

## 3. Regras verificadas por `npm run test:ui`

Mesmo modelo do `test:arch`. A dívida atual fica congelada em `src/__tests__/ui/design-system-baseline.json` e o número só pode cair.

| Regra | Verifica | Natureza |
| --- | --- | --- |
| UI-001 | `text-[<n>(px\|rem\|em)]` | catraca por arquivo |
| UI-002 | hex `#RGB`, `#RRGGBB` ou `#RRGGBBAA` dentro de literal de string ou template | catraca por arquivo |
| UI-003 | `rounded(-<lado>)?-[<n>(px\|rem)]` | catraca por arquivo |
| UI-004 | arquivo `.tsx` com mais de 400 linhas | **alerta operacional**: arquivo da baseline não pode crescer; arquivo novo acima de 400 só com justificativa em `UI_004_JUSTIFICATIVAS` (caminho, motivo, data) |
| UI-005 | contagem abaixo da baseline sem regravar | trava o ganho |
| UI-006 | import de outra área por caminho interno: `@/features/<outra>/<qualquer>`, caminho relativo que cruza área ou `import()` dinâmico | catraca por arquivo; exceções em `UI_006_EXCECOES` (de, para, motivo, data); a lista começa vazia |
| UI-007 | ciclo entre áreas no grafo de imports (`import` e `import type`) | catraca com os ciclos atuais listados; vira absoluta ao fim de UI-FUND-04 |
| UI-008 | violação da tabela de camadas (§1); `screens/` com `fetch(` ou `'/api/`; import de `__tests__` de outra área | catraca por arquivo |

### Comportamento da baseline

- `node scripts/ui-ratchet.mjs --write` regrava os números. Além dos números por arquivo, guarda o **total por regra**.
- `--write` **recusa aumentar** o total de qualquer regra. Para aumentar, é preciso `--allow-increase "<motivo>"`; o motivo fica gravado no JSON e aparece no diff do PR.
- Mover ou renomear arquivo com dívida (refatoração) é permitido: o teste por arquivo acusa, `--write` aceita porque o total não sobe.
- Arquivo apagado some da baseline no próximo `--write`. Antes disso, UI-005 acusa.

### Exceção por linha

`// ui-ratchet-ignore UI-00N: <motivo>` na linha anterior exclui uma ocorrência. Usar só para falso positivo (ex.: âncora `#add` num `href`). O teste lista as exceções no relatório e falha se faltar motivo.

### Varredura

`src/features/**`, `src/components/v3/**`, `src/app/**` (`.ts`/`.tsx`), exceto `*.test.*`, `*.spec.*` e `__tests__/`. `src/components/ui/**` (shadcn) e `src/app/api/**` ficam fora. Imports com alias `@/` e relativos são resolvidos para caminho real antes de classificar a área.

## 4. Ficha de tela proporcional

| Nível | Quando | O que registrar |
| --- | --- | --- |
| Checklist | texto, cor, espaçamento, ícone, bug visual localizado | PR com captura antes/depois e `test:ui` sem aumento |
| Ficha curta | estado novo, campo novo, ajuste de fluxo numa tela | seções Referência, Estados afetados e Desvios do [modelo](../FICHA-TELA-TEMPLATE.md) |
| Ficha completa | tela nova, refazer tela, mudança de navegação ou de papel | [modelo](../FICHA-TELA-TEMPLATE.md) inteiro |

Na dúvida entre dois níveis, usar o maior.

## 5. Entregas

1. `docs/adr/DEC-031-...md` revisada: seções 1–4 resumidas com link para esta spec, regras UI-006..008 e ajustes de Thyago registrados.
2. `docs/specs/mvp-v3/ui/FICHA-TELA-TEMPLATE.md` com a tabela de níveis.
3. `scripts/ui-ratchet.mjs` (varredura, resolução de imports, grafo, `--write`, `--allow-increase`) + `src/__tests__/ui/design-system-ratchet.test.ts` + baseline + script `"test:ui"` no `package.json`.
4. `docs/Technical-Guidelines.md`, seção "Front-end": estrutura, camadas, propriedade e regras.
5. `AGENTS.md` §1.2 com `npm run test:ui` entre os gates; `docs/adr/README.md` com DEC-031; job de CI que roda `test:ui` junto com `test:arch`.

## 6. Casos de borda

| Caso | Comportamento esperado |
| --- | --- |
| `#fff` em comentário | não conta (só literal de string/template) |
| `href="#add"` ou id de âncora com letras hex | conta; se for falso positivo, `ui-ratchet-ignore` com motivo |
| `text-[length:var(--x)]`, `text-[clamp(...)]` | não conta em UI-001 (não é tamanho fixo) |
| `md:text-[13px]`, `hover:rounded-[18px]`, `[&>p]:text-[12px]` | conta, com qualquer prefixo de variante |
| `cn('a', cond && 'text-[13px]')` e template string | conta |
| `import type { X } from '@/features/agenda/agenda-model'` | conta em UI-006 e UI-007 |
| `import('../agenda/painel')` ou `next/dynamic` | conta em UI-006 |
| `../../agenda/x` a partir de `features/inicio` | resolvido e conta como `inicio → agenda` |
| import do próprio `index.ts` de outra área | permitido |
| área importando `@/features/shared/...` ou `@/components/v3` | permitido |
| arquivo renomeado com a mesma dívida | teste por arquivo acusa; `--write` aceita (total igual) |
| PR que aumenta o total | `--write` recusa sem `--allow-increase "<motivo>"` |
| baseline ausente ou JSON inválido | teste falha com mensagem "rode node scripts/ui-ratchet.mjs --write" |
| arquivo `.tsx` vazio ou só tipos | não quebra a varredura |

## 7. Aceite

- AC-01.1: `npm run test:ui` verde na `main` atual com a baseline gerada; tempo menor que 10 s localmente.
- AC-01.2: um teste automatizado por linha da §6, com fixtures de código-fonte em memória, sem tocar o repositório.
- AC-01.3: prova negativa no repositório real, uma por regra, registrada no handoff e desfeita.
- AC-01.4: números da baseline (total por regra) no handoff e na fila, para as specs seguintes mostrarem a queda.
- AC-01.5: nenhum arquivo de produto alterado nesta spec; `test:arch`, `vitest`, `tsc`, `lint`, `check:plan` PASS.

## Não escopo

Mover ou corrigir código (fica em 02–04); tokens tipográficos (04); baseline visual Linux/CI.
