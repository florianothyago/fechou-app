---
id: BE-04
status: specified
date: 2026-10-29
marco: M4
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-04 — Atendimento: fechamento por papel, ganhos e notificações da equipe

Resultado: fechar a comanda funciona igual para gestora, recepcionista e profissional, cada uma vendo só o que pode; a profissional vê ganhos e histórico com a própria parte; a equipe recebe avisos no sino. Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[financeiro](../../../modules/financeiro.md) e [comunicacao](../../../modules/comunicacao.md) § Extensão v3; [DEC-027](../../../adr/DEC-027-Papel-Recepcionista-e-Projecao-por-Papel.md); [Business-Rules](../../../product/Business-Rules.md) `BR-FIN-010`, `BR-CLI-009`, `BR-MSG-007`; [UI-05](../ui/UI-05-FECHAMENTO-COMPARTILHADO.md) e contrato FIN-PREVIEW em [API-CONTRACTS](../API-CONTRACTS.md).

## Tarefas e aceite

1. **M4.BE-FECHAMENTO — fechamento e prévia por papel:** recepcionista autorizada no fechamento; `anotacaoTecnica?` grava `ClienteAnotacaoTecnica`; prévia e recibo projetados. AC: resposta de `R` e `C` sem chaves de divisão; anotação aparece na próxima visita da cliente; replay devolve o mesmo recibo projetado para o papel de quem pergunta.
2. **M4.BE-GANHOS — ganhos e histórico da profissional:** `/api/profissional/ganhos` por dia/semana/mês com recibos. AC: só a própria parte (comissão + gorjeta); totais batem com o ledger da profissional.
3. **M4.BE-NOTIF — notificações da equipe:** `NotificacaoEquipe`, `NotificarEquipeUseCase` reagindo a reserva nova, cancelamento, remarcação (profissional dona), falha de envio e diferença de caixa (gestora); `/api/notificacoes`. AC: profissional só recebe dos próprios horários; evento `notificacao.nova` no canal ao vivo.

## Testes focais
Projeção do fechamento por papel; consumidor de notificações; rota de ganhos.

## Não escopo
Caixa e repasses (BE-05); mensagens para clientes (BE-06).
