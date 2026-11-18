---
id: UI-FUND-03
status: done
date: 2026-11-17
updated: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-03 — Financeiro › Visão geral só com dados reais

> **Objetivo deste documento:** garantir que nenhum número da Visão geral seja inventado, mostrando apenas o que `GET /api/financeiro/visao-geral` devolve e explicando com texto o que ainda não existe.

Depende de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md). Decisão de Thyago em 2026-11-17: "tira os dados falsos". Referência: lab `desk-21..24` ([inventário](../../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)); contrato em [API-CONTRACTS](../../API-CONTRACTS.md) (~linha 268). A tela existe só no computador (`FinanceiroComputador`); no celular, o Financeiro usa `FinanceiroCelular`, que não muda.

## Diagnóstico (`src/features/financeiro/visao-geral/aba-visao-geral.tsx`, 1.365 linhas)

Só `ticketMedio` (valor e variação) e `profissionais` (nome, faturamento, atendimentos, ocupação) vêm da API. O resto é fixo ou sintético:

| Bloco | Hoje | Linhas |
| --- | --- | --- |
| Curva acumulada, previsão e meta | seno + `META = 45000` + escala `38420` | 278-304 |
| Barras de 12 meses | valores fixos nov–out | 307-320 |
| Serviços | lista fixa (Coloração 9.860…) e lucro por serviço | 336-344 |
| Clientes 6 meses, origens, perdas | fixos | 348-363, 1129-1182 |
| Despesas por categoria | lista fixa (Aluguel 2.800…) | 367-378 |
| Ocupação por hora | fórmula com seno | 380-398 |
| Lucro, Agenda ocupada, Voltam no ritmo | `11140`, `"71%"`, `"64%"` e minigráficos fixos | 513-544 |
| Textos | "Outubro", "vs setembro", "1 a 28 out", "11 horários livres", "cobertas desde 9 out" | vários |
| Ações | "Divulgar horários livres" e "Criar campanha" só mostram toast | 867-881, 1264-1275 |
| Profissional | `retorno: 70` e papel fixo "Profissional" | 326-330 |

## O que a API devolve (verificado em `PrismaVisaoGeral.ts`)

Valores em reais BRL; só gestora. `periodo` aceita `mes|semana|ano`; a tela usa `mes` e `ano`. `ano` é o **ano civil** (jan–dez), não "últimos 12 meses". Campos:

- `indicadores`: faturamento, ticketMedio, atendimentos, ocupacaoPct, resultado, e `variacaoPct` contra o período anterior (`null` quando o anterior é zero). `resultado` não tem variação.
- `acumulado` diário: `realizado` até hoje e `previsto` depois, pela média dos dias úteis. Os dois são `null` quando não há média.
- `meta`: **sempre `null`** hoje.
- `servicos` (faturamento, atendimentos), `profissionais` (faturamento, atendimentos, ocupacaoPct), `clientes` (novas, retorno, sumidas), `ocupacaoPorHora` (diaSemana 0=Dom..6, hora, pct), `despesasPorTipo` (fixa, variavel).

## Tela resultante

| Bloco | Mostra | Fonte |
| --- | --- | --- |
| Filtro | "Mês" / "Ano"; subtítulo "comparando com <mês anterior / ano anterior>" | `periodo.de` |
| Destaque Faturamento | valor, variação, intervalo `de`–`ate` | `indicadores`, `periodo` |
| Meta | só quando `meta !== null` | `meta` |
| Previsão | "deve fechar em R$ X" (último `previsto`) + barra realizado/previsto | `acumulado` |
| 4 indicadores | Ticket médio, Resultado do salão, Agenda ocupada, Atendimentos (no lugar de "Voltam no ritmo"), com variação quando houver; sem minigráfico | `indicadores` |
| Gráfico mês | linha acumulada realizada + trecho previsto tracejado | `acumulado` |
| Gráfico ano | barras por mês: último acumulado do mês − último do mês anterior; mês só previsto em tom claro | `acumulado` |
| Tabela (alternar) | a mesma série do gráfico ativo | `acumulado` |
| Serviços | ranking por faturamento: nome, valor, atendimentos | `servicos` |
| Profissionais | nome, faturou, ticket (faturamento ÷ atendimentos), anel de agenda ocupada | `profissionais` |
| Clientes | três números: novas, voltaram, sumidas, com link para Clientes | `clientes` |
| Ocupação por dia e hora | mapa com dias seg→dom e horas presentes na API; rampa `--chart-seq-1..7` | `ocupacaoPorHora` |
| Despesas | total, % do faturamento, barra fixa × variável, "Gerenciar" → aba Despesas | `despesasPorTipo` |
| **Sai** | origens, perdas/faltas, clientes 6 meses, categorias de despesa, lucro por serviço, adicionais, insights, anel "clientes voltam", papel fixo e as duas ações com toast | — |

O que sai fica listado na ficha como **pendência de backend** (o campo que o contrato precisaria ter) e não volta sem esses dados.

## Casos de borda

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| C1 | `meta: null` | Nenhum texto "Meta" nem linha de meta; Previsão sem "% da meta" |
| C2 | `meta` com valor (futuro) | Linha e "% da meta" aparecem; % arredondado; barra limitada a 100% e o texto mostra o valor real (ex.: 120%) |
| C3 | Período em andamento | Linha realizada até hoje + tracejado previsto; Previsão "deve fechar em R$ X" |
| C4 | Período encerrado (todos os `previsto` nulos e último `realizado` preenchido) | Sem tracejado; Previsão vira "fechou em R$ X" |
| C5 | Sem média (nenhum dia útil até hoje, ex.: dia 1 é domingo) | Previsão oculta; gráfico só com o realizado |
| C6 | Nenhum atendimento finalizado no período | Destaque R$ 0; gráfico e tabela mostram "Nenhum atendimento finalizado neste período"; Serviços e Profissionais com textos de vazio |
| C7 | `variacaoPct` `null` | "sem comparação" no lugar da porcentagem |
| C8 | Variação 0 ou negativa | 0: neutro; negativa: tom vermelho e seta para baixo (texto, não só cor) |
| C9 | `resultado` negativo | Valor com sinal "−R$ X" e tom vermelho; sem variação |
| C10 | Estorno faz o acumulado cair ou um mês ficar negativo | Eixo começa em `min(0, menor valor)`; barra negativa desce da linha zero; rótulo mostra o valor |
| C11 | Ano civil no meio do ano | Meses passados realizados, mês atual misto, futuros previstos (claros) ou vazios quando sem previsão |
| C12 | Janeiro em modo mês | "comparando com dezembro"; modo ano em 2026 compara com 2025 |
| C13 | `ticket` de profissional com 0 atendimentos | Não divide; mostra "—" |
| C14 | Faturamento 0 com despesas | Despesas mostram o total, sem "% do faturamento" (evita divisão por zero) |
| C15 | Despesas 0 | "Nenhuma despesa lançada"; barra oculta |
| C16 | `ocupacaoPorHora` vazio | "Sem horários de funcionamento no período" |
| C17 | Horas não contíguas (intervalo de almoço) ou dia sem expediente | Só horas e dias presentes; célula ausente fica vazia com título "fechado" |
| C18 | `pct` acima de 100 ou abaixo de 0 | Limita a 0–100 para a cor; o título mostra o valor limitado |
| C19 | Muitos serviços (20+) ou profissionais (8+) | Serviços: top 7 + "e mais N" com o total restante; profissionais: grade que quebra linha |
| C20 | Nomes longos | Truncados com reticências e nome completo no `title` |
| C21 | Valores grandes (R$ 1.234.567) | Formato pt-BR sem estourar o cartão; o eixo usa "1,2 mi" |
| C22 | Erro de leitura | `ReadStateView` com "Não foi possível carregar a visão geral" + tentar de novo; nunca R$ 0 |
| C23 | Trocar Mês ↔ Ano | Mantém o dado anterior visível enquanto carrega (`keepPrevious`); não pisca vazio |
| C24 | Fuso do salão | Datas e rótulos vêm de `periodo.de/ate` (civis) e são formatados em UTC, sem depender do fuso do navegador |

## Estrutura (padrão de UI-FUND-01)

`src/features/financeiro/visao-geral/` (renomeada para `financeiro` em UI-FUND-04):

- `api/` — contrato atual (`visao-geral-contract.ts`), movido sem mudança.
- `hooks/use-visao-geral.ts` — movido sem mudança.
- `model/visao-geral.ts` — funções puras: `formatarVariacao(v)`, `rotuloPeriodo(periodo, tipo)`, `resumoPrevisao(acumulado)`, `serieMensal(acumulado)`, `gradeOcupacao(itens)`, `nivelRampa(pct)`, `escalaEixo(min, max)`, `ticketDe(faturamento, atendimentos)`, `money`, `compacto`.
- `components/` — `grafico-acumulado.tsx`, `grafico-mensal.tsx`, `mapa-ocupacao.tsx`, `cartoes.tsx` (StatTile, CardCabecalho, SecaoSeparador, Delta, RingGauge), cada um com até 400 linhas e só com tokens (`var(--purple-d)`, `var(--chart-seq-n)`, `var(--chart-grid)`, `var(--chart-muted)`).
- `screens/aba-visao-geral.tsx` — composição; mantém o export `AbaVisaoGeral` usado por `financeiro-page.tsx`.

## Aceite

- AC-03.1: `rg -n "Math.sin|45000|38420|'Outubro'|vs setembro|toast\\(" src/features/financeiro/visao-geral` sem resultado.
- AC-03.2: teste do model para C2–C5, C7, C10–C14, C17, C18, C21 e C24.
- AC-03.3: teste da tela com resposta mockada para C1, C6, C8, C9, C15, C16, C19, C20, C22 e C23, verificando que todo valor exibido aparece na resposta mockada.
- AC-03.4: E2E com fixture real (`auditoria-mvp`): o faturamento da Visão geral é igual ao do Financeiro › Mês do mesmo mês; resposta e tela conferidas em centavos.
- AC-03.5: capturas em 1180 e 1440 px (mês com dados, ano, período vazio) enviadas a Thyago com a lista do que saiu; aprovadas.
- AC-03.6: arquivos novos sem ocorrência de UI-001..008; baseline regravada com queda; axe sem crítico/sério; gráficos com `role="img"` e `aria-label` que dizem o valor.
