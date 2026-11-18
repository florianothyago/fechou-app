---
lifecycle: active
knowledge_kind: fact
project: Fechou
updated: 2026-11-17
---

# Ficha — Financeiro › Visão geral (computador)

> **Objetivo deste documento:** registrar o que a Visão geral mostra, de onde vem cada número e o que saiu por falta de dado real ([UI-FUND-03](../fundacao/UI-FUND-03-VISAO-GERAL-REAL.md)).

Nível: ficha completa (refazer tela). Referência: lab `desk-21..24`. Só gestora; só computador (`FinanceiroComputador`). Fonte única: `GET /api/financeiro/visao-geral?periodo=mes|ano&ref=<dia>`.

## Estados

| Estado | Comportamento |
| --- | --- |
| Carregando | esqueleto do `ReadStateView` |
| Erro | "Não foi possível carregar a visão geral" + tentar de novo; nunca R$ 0 |
| Trocando Mês ↔ Ano | dado anterior continua com os próprios rótulos (tipo do período vem da resposta) |
| Período sem atendimento | textos de vazio em gráfico, serviços e profissionais |
| Sem despesa / sem expediente | "Nenhuma despesa lançada" / "Sem horários de funcionamento no período" |

## Desvios do lab (aprovação de Thyago pendente pelas capturas)

- Texto secundário em `text-ink-2`: `text-ink-3` (#8A8D96) tem contraste 3,29:1 e reprova WCAG AA. O token vale para todo o app; corrigir na lapidação.
- "Voltam no ritmo" trocado por "Atendimentos"; minigráficos removidos (não há série por período no contrato).
- Rótulos "Mês"/"Ano" no lugar de "Outubro"/"Últimos 12 meses"; "Ano" é o ano civil, como a API.

## Pendências de backend (saíram da tela e só voltam com o campo no contrato)

| Bloco removido | Campo que o contrato precisaria |
| --- | --- |
| Origem das clientes | `clientes.porOrigem[]` |
| Perdas e faltas | `atendimentos.faltas`, `cancelados` |
| Clientes nos últimos 6 meses | `clientes.serieMensal[]` |
| Despesas por categoria | `despesas.porCategoria[]` (hoje só fixa/variável) |
| Lucro por serviço | custo por serviço |
| Anel "clientes voltam no ritmo" | taxa de retorno por profissional e do salão |
| Minigráficos dos indicadores | série por indicador |
| "Divulgar horários livres", "Criar campanha" | fluxo real de comunicação (hoje só toast) |
| Meta do mês | `meta` existe no contrato, mas é sempre `null` até haver cadastro de meta |

## Lapidação 2026-11-18 (tela 2)

- **Corrigido:** "Resultado do salão" cortava o valor ("-R$ 2.527,..."). Indicador estreito usa reais inteiros (`moneyInteiro`), como o lab (`R$ 11.140`); o valor completo fica no `title`.
- **Corrigido:** cartão da profissional cortava o nome ("Dani Mec...") e quebrava o ticket. Agora nome em cima, linha inteira; abaixo, anel da agenda com "Faturou" e "Ticket", como o lab `desk-22`.
- **Para Thyago decidir:** o mapa de ocupação parece vazio no demo porque a ocupação real é 0–5% e a escala de cor vai de 0 a 100%. Opção: escala relativa ao maior valor do período (mostra onde há mais movimento, mas 5% pareceria "cheio").
- **Sub-visões (Serviços, Clientes, Ocupação):** as capturas `desk-22..24` em `app-shots/` são cópias do lab, não do app. As diferenças restantes dependem das pendências de backend acima (lucro por serviço, adicionais, origem e série de clientes, faltas).
