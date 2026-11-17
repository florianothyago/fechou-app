---
id: UI-FUND-01
status: specified
date: 2026-11-17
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

Uma área pequena pode omitir pastas vazias. Uma sub-área grande (ex.: `financeiro/visao-geral`) repete a mesma estrutura dentro de si.

| Camada | Pode importar | Não pode importar |
| --- | --- | --- |
| `api/` | `shared/http`, `zod` | React, `hooks/`, `screens/`, `components/` |
| `model/` | `api/` (tipos), `shared/formato` | React, `hooks/`, `screens/`, `components/` |
| `hooks/` | `api/`, `model/`, `shared/query`, `shared/live`, `shared/commands` | `screens/`, `components/` |
| `components/` | `model/`, `components/v3`, `components/ui`, tipos de `api/` | `api/` (valores), `hooks/` da área, `shared/query` |
| `screens/` | tudo acima da própria área; outras áreas só pela fachada | URL de API, `fetch` |

`src/app/**/page.tsx` só importa a fachada de uma área e devolve a tela. Nada de lógica na rota.

## 2. Propriedade das peças (UI-008)

A pergunta é **qual responsabilidade a peça tem e quem é o dono dela**. Não importa quantas áreas a usam.

| Tipo de peça | Dono | Exemplo atual |
| --- | --- | --- |
| Visual sem regra de negócio | `src/components/v3` | `inicio/avatar.tsx` |
| Formatação genérica pt-BR (data, plural, nome) | `src/features/shared/formato` | `primeiroNome`, `plural`, `dataExtensa`, `somarDias` de `inicio/hoje-model.ts` |
| Conceito de negócio | área do conceito, exposta pela fachada | grade da agenda (`gestora-mobile/grade-contract.ts`) pertence a `agenda` |
| Infraestrutura de dados do cliente | `src/features/shared/{http,query,live,commands}` | já existe |
| Ajudante de teste | `tests/helpers/ui/` | `inicio/__tests__/apoio.tsx` |

Mover para `shared` exige que a peça não tenha regra de negócio de uma área. Regra de negócio fica na área dona, mesmo que outras áreas a usem.

## 3. Regras verificadas por `npm run test:ui`

Mesmo modelo do `test:arch`: dívida atual congelada em `src/__tests__/ui/design-system-baseline.json`; número só pode cair; ao cair, a baseline é regravada (`node scripts/ui-ratchet.mjs --write`) e o diff entra no PR.

| Regra | Verifica | Natureza |
| --- | --- | --- |
| UI-001 | `text-[<n>px]` por arquivo | catraca |
| UI-002 | hex `#RGB`/`#RRGGBB` literal por arquivo | catraca |
| UI-003 | `rounded*-[<n>px]` por arquivo | catraca |
| UI-004 | arquivo `.tsx` > 400 linhas | **alerta operacional**: entra na baseline com o tamanho atual; não pode crescer; arquivo novo acima de 400 precisa de justificativa em `UI_004_JUSTIFICATIVAS` no próprio teste |
| UI-005 | contagem abaixo da baseline sem regravar | trava o ganho |
| UI-006 | import de outra área por caminho interno (`@/features/<outra>/<arquivo>`) | catraca; exceções técnicas listadas em `UI_006_EXCECOES` com motivo |
| UI-007 | ciclo entre áreas no grafo de imports | absoluta após UI-FUND-04; até lá, catraca com os ciclos atuais listados |
| UI-008 | `components/` importando `hooks/`, `api/` (valor) ou `shared/query`; `screens/` com `fetch(`/`'/api/`; área importando `__tests__` de outra | catraca |

Exceções aceitas em UI-006 nesta rodada: nenhuma. A lista começa vazia e cada entrada precisa de motivo e data.

Varredura: `src/features/**`, `src/components/v3/**`, `src/app/**` (`.ts`/`.tsx`, exceto `*.test.*` e `__tests__/`). `src/components/ui/**` (shadcn) fica fora.

## 4. Ficha de tela proporcional

| Nível | Quando | O que registrar |
| --- | --- | --- |
| Checklist | texto, cor, espaçamento, ícone, bug visual localizado | PR com captura antes/depois e `test:ui` sem aumento |
| Ficha curta | estado novo, campo novo, ajuste de fluxo numa tela | seções Referência, Estados afetados e Desvios do [modelo](../FICHA-TELA-TEMPLATE.md) |
| Ficha completa | tela nova, refazer tela, mudança de navegação ou de papel | [modelo](../FICHA-TELA-TEMPLATE.md) inteiro |

## 5. Entregas

1. `docs/adr/DEC-031-...md` revisada com as seções 1–4 (resumo + link para esta spec) e o registro dos ajustes de Thyago.
2. `docs/specs/mvp-v3/ui/FICHA-TELA-TEMPLATE.md` com a tabela de níveis.
3. `scripts/ui-ratchet.mjs` (varredura, grafo de imports, `--write`) + `src/__tests__/ui/design-system-ratchet.test.ts` + baseline + script `test:ui` no `package.json`.
4. `docs/Technical-Guidelines.md` seção "Front-end": estrutura, camadas, propriedade e regras.
5. `AGENTS.md` §1.2 com `npm run test:ui` entre os gates obrigatórios; `docs/adr/README.md` com DEC-031.

## 6. Aceite

- AC-01.1: `npm run test:ui` verde na `main` atual com a baseline gerada.
- AC-01.2: prova negativa registrada no handoff, uma por regra. Exemplos: `text-[13px]` novo reprova UI-001; `import ... from '@/features/inicio/avatar'` num arquivo novo reprova UI-006; um ciclo novo reprova UI-007; `fetch(` numa tela reprova UI-008; remover uma ocorrência sem regravar reprova UI-005.
- AC-01.3: os números da baseline estão no handoff, para que cada spec seguinte mostre a queda.
- AC-01.4: nenhum arquivo de produto alterado nesta spec.

## Não escopo

Mover ou corrigir código (fica em 02–04); tokens tipográficos (04); baseline visual Linux/CI.
