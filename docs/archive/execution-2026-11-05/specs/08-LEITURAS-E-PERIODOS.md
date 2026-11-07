---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-08 — Leituras confiáveis e períodos explícitos

Estado: especificado. Prioridade: alta para financeiro. Dependências: IMP-01 para datas locais, IMP-11 para apresentação.

## Evidência, risco e escolha

`financeiro/page.tsx` transforma corpo sem dados em zero/lista vazia sem checar HTTP. `historico` calcula fim exclusivo amanhã menos seis dias; gráfico apresenta sete posições e cruza labels formatados. Risco de erro parecer ausência de receita e gráfico divergir da consulta.
Alternativas: mensagem geral ou estados explícitos por consulta. Recomendação: contrato tipado + carregando/vazio/erro/desatualizado.

## Contrato

- Verificar status HTTP e schema de resposta; tratar falha de autenticação separadamente. `0` só é dado confirmado pelo servidor, nunca fallback para indisponibilidade.
- Preservar último dado válido em refresh com erro, identificando desatualização/última atualização e permitindo retry. Primeiro carregamento com falha não mostra total confirmado.
- Proposta definida para filtro atual: últimos 7 dias incluindo hoje; intervalo de datas civis `[hoje-6,amanhã)`. Rótulo torna essa semântica explícita. Para outros períodos, distinguir mês civil de últimos 30 dias; não trocar filtro legado sem atualizar contrato e regressão.
- Resposta de séries usa `date: YYYY-MM-DD`, `total` e unidade declarada, limites inclusivo/exclusivo e fuso; labels localizados são apresentação. Compatibilidade com campos antigos durante migração de consumidores.
- Resumo operacional por dia do atendimento e movimentação por data real de liquidação devem ser identificados; pagamentos tardios não podem aparecer como receita recebida em data de atendimento sem indicar critério. Aplicar BR-FIN-009/IMP-07.
- Listas com volume exigem paginação/ordem estável em IMP-12; mudanças de filtro rápidas não podem mostrar resposta atrasada do filtro anterior. Cancelar/ignorar fetch obsoleto.
- Validar e documentar DTOs das fronteiras alteradas; remover `any` nelas sem reescrita indiscriminada do repositório.

## Aceite e entrega

- AC-08.1: HTTP 401/403/500, JSON inválido e offline mostram estado correto; nenhum produz zero como dado confirmado.
- AC-08.2: atualização com erro mantém dado antigo identificado; retry bem-sucedido limpa erro; payload confirmado vazio exibe vazio real.
- AC-08.3: sete datas únicas e inclusivas de hoje; virada de ano/mês/bissexto e nenhum cruzamento por label.
- AC-08.4: alternar filtros sob respostas fora de ordem mantém o filtro escolhido e série correspondente; totais reconciliam com SQL e critério de competência/caixa.

Read: consultas agenda/financeiro, DTOs atuais e `FinancialOverview`; write: componentes/hooks de leitura, queries e rotas correspondentes, testes E2E-07/08/12 e regressões de componentes/domínio. Sem migration prevista. Reversão mantém campos anteriores enquanto houver consumidores antigos.
