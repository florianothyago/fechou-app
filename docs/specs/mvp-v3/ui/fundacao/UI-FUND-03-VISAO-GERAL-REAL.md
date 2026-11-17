---
id: UI-FUND-03
status: specified
date: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-03 — Financeiro › Visão geral só com dados reais

> **Objetivo deste documento:** garantir que nenhum número da Visão geral seja inventado, mostrando apenas o que `GET /api/financeiro/visao-geral` devolve e explicando com texto o que ainda não existe.

Depende de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md). Decisão de Thyago em 2026-11-17: "tira os dados falsos". Referência: lab `desk-21..24` ([inventário](../../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)); contrato em [API-CONTRACTS](../../API-CONTRACTS.md) linha ~268.

## Diagnóstico (`src/features/finance/visao-geral/aba-visao-geral.tsx`, 1.365 linhas)

Só `ticketMedio` (valor e variação) e `profissionais` (nome, faturamento, atendimentos, ocupação) vêm da API. O resto é fixo ou sintético:

| Bloco | Hoje | Linha |
| --- | --- | --- |
| Curva acumulada, previsão e meta | seno + `META = 45000` + escala `38420` | 278-304 |
| Barras de 12 meses | valores fixos nov–out | 307-320 |
| Serviços | lista fixa (Coloração 9.860…) e lucro por serviço | 336-344 |
| Clientes 6 meses, origens, perdas | fixos | 348-363, 1129-1182 |
| Despesas por categoria | lista fixa (Aluguel 2.800…) | 367-378 |
| Ocupação por hora | fórmula com seno | 380-398 |
| Lucro, Agenda ocupada, Voltam no ritmo | `11140`, `"71%"`, `"64%"` e minigráficos fixos | 513-544 |
| Textos | "Outubro", "vs setembro", "1 a 28 out", "11 horários livres", "cobertas desde 9 out" | vários |
| Ações | "Divulgar horários livres" e "Criar campanha" mostram só um toast | 867-881, 1264-1275 |
| Profissional | `retorno: 70` e papel fixo "Profissional" | 326-330 |

## O que a API devolve (verificado em `PrismaVisaoGeral.ts`)

Valores em reais BRL. `periodo` aceita `mes|semana|ano`. `ano` é o ano civil (jan–dez), não "últimos 12 meses". Campos: `indicadores` (faturamento, ticketMedio, atendimentos, ocupacaoPct, resultado, variacaoPct contra o período anterior; `resultado` sem variação), `acumulado` diário (`realizado` até hoje, `previsto` depois pela média dos dias úteis), `meta` (**sempre `null`** hoje), `servicos` (faturamento, atendimentos), `profissionais` (faturamento, atendimentos, ocupacaoPct), `clientes` (novas, retorno, sumidas), `ocupacaoPorHora` (diaSemana 0=Dom..6, hora, pct), `despesasPorTipo` (fixa, variavel).

## Tela resultante

| Bloco | Fica | Fonte | Sem dado |
| --- | --- | --- | --- |
| Filtro | "Mês" / "Ano"; subtítulo "comparando com <mês anterior/ano anterior>" | `periodo.de` | — |
| Destaque Faturamento | valor, variação, intervalo `de`–`ate` | `indicadores` | variação `null`: "sem comparação" |
| Meta | só quando `meta !== null` | `meta` | oculto; nada de "Meta" na tela |
| Previsão | "deve fechar em R$ X" (último `previsto`) e barra realizado/previsto | `acumulado` | período encerrado: "fechou em R$ X"; sem média: bloco oculto |
| 4 indicadores | Ticket médio, Resultado do salão, Agenda ocupada, Atendimentos (substitui "Voltam no ritmo"), cada um com variação quando existir | `indicadores` | sem minigráfico (não há série por indicador) |
| Gráfico mês | linha acumulada realizada + trecho previsto tracejado; eixo com marcas redondas | `acumulado` | sem atendimentos: "Nenhum atendimento finalizado neste período" |
| Gráfico ano | barras por mês derivadas do acumulado (último acumulado do mês − do mês anterior); mês só previsto em tom claro | `acumulado` | idem |
| Tabela (alternar) | mesma série do gráfico, com valores reais | `acumulado` | idem |
| Serviços | ranking por faturamento: nome, valor, atendimentos; sem alternância "Lucro" | `servicos` | "Nenhum serviço faturado no período" |
| Profissionais | nome, faturou, ticket (faturamento ÷ atendimentos), anel de agenda ocupada; sem anel "clientes voltam" nem papel fixo | `profissionais` | "Nenhum atendimento de profissional no período" |
| Clientes | três números: novas, voltaram, sumidas (com link para Clientes) | `clientes` | zeros aparecem como 0 (são dados reais) |
| Ocupação por dia e hora | mapa com dias (seg→dom) e horas presentes na API; rampa `--chart-seq-1..7`; título de cada célula com "%" | `ocupacaoPorHora` | "Sem horários de funcionamento no período" |
| Despesas | total, % do faturamento (se faturamento > 0), barra fixa × variável, botão "Gerenciar" → aba Despesas | `despesasPorTipo` | total 0: "Nenhuma despesa lançada" |
| Sai | origens, perdas/faltas, clientes 6 meses, categorias de despesa, lucro por serviço, adicionais, insights e as duas ações com toast | — | — |

O que sai fica listado na ficha como **pendência de backend** (o que o contrato precisaria ter) e não volta sem esses dados.

## Estrutura (já no padrão de UI-FUND-01)

`src/features/finance/visao-geral/` (renomeada para `financeiro` em UI-FUND-04):

- `api/` — contrato atual (`visao-geral-contract.ts`) movido sem mudança.
- `hooks/use-visao-geral.ts` — movido sem mudança.
- `model/visao-geral.ts` — funções puras: `formatarVariacao(v)`, `rotuloPeriodo(periodo, tipo)`, `resumoPrevisao(acumulado)`, `serieMensal(acumulado)`, `gradeOcupacao(itens)`, `nivelRampa(pct)`, `escalaEixo(max)`, `money`, `compacto`.
- `components/` — `grafico-acumulado.tsx`, `grafico-mensal.tsx`, `mapa-ocupacao.tsx`, `cartoes.tsx` (StatTile, CardCabecalho, SecaoSeparador, Delta, RingGauge), cada um ≤ 400 linhas e só com tokens (`var(--purple-d)`, `var(--chart-seq-n)`, `var(--chart-grid)`, `var(--chart-muted)`).
- `screens/aba-visao-geral.tsx` — composição; mantém o export `AbaVisaoGeral` usado por `financeiro-page.tsx`.

## Aceite

- AC-03.1: `rg -n "Math.sin|45000|38420|'Outubro'|setembro|toast\\(" src/features/finance/visao-geral` sem resultado.
- AC-03.2: teste do model (períodos mês/ano, virada de ano em "anterior", previsão em andamento/encerrada/sem média, série mensal com mês só previsto e mês sem dado, grade seg→dom, rampa 0/50/100, escala com máximo 0).
- AC-03.3: teste da tela com resposta mockada: mostra os valores enviados; com `meta: null` não existe texto "Meta"; com listas vazias aparecem os textos de "Sem dado"; tabela alterna e mostra a série real.
- AC-03.4: E2E com fixture real (`auditoria-mvp`): o faturamento exibido é igual ao do Financeiro › Mês para o mesmo mês.
- AC-03.5: captura 1180 px (mês e ano) e 390 px enviada para aprovação de Thyago, com a lista do que saiu.
- AC-03.6: arquivos novos sem ocorrência de UI-001..003; baseline regravada com queda.
