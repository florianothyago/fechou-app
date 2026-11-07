---
title: Estado operacional do MVP
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** indicar a entrega atual e o próximo bloqueio sem repetir execução já comprovada.

## Base e resultado

Checkout Fechou/app, branch codex/auditoria-mvp-20261106. Base1507c12; pacote verificado do lote1 registrado no commit desta entrega (consulte git log). CLAUDE.md não rastreado preexistente preservado. Sem schema/migration, merge/push/deploy.

Duas correções reais: operação pai transacional no fechamento de caixa e na oferta da lista de espera. Provas financeiras, calendário e eventos ampliadas; novo caso HTTP/SQL serviço60+adicional30 fecha TMP-03. [Relatório e limites](../quality/COR-LOTE-1-2026-11-06.md).

Verificação atual: arquitetura21 PASS; comum1108 PASS/127 SKIP; PostgreSQL130 PASS/0 SKIP; tipos/lint/build PASS. Não somar contagens de integração como casos únicos. Chromium completo15 PASS/5 FAIL: as mesmas jornadas AUD-TELAS, AUD-RECEPCAO, AUD-DETALHE, AUD-NOVO-SALAO e AUD-VERDADE continuam reprovadas em COR-01/06/07. Novos eventos/link público e recuperação financeira passam. Revisão separada sem bloqueante nas duas correções; comentário documental corrigido. Isso não comprova MVP pronto ou aceite das usuárias.

## Continuidade

COR-02/03 done com aceite técnico local e limites do relatório. COR-05 blocked por revogação EVT-05/COR-04. COR-01/04 needs_definition; COR-06 e UI continuam bloqueadas. Lotes2–4 não entregues. [Fila](WORK-QUEUE.json), [plano](../specs/mvp-v3/corrections/EXECUTION-BATCHES.md), [handoff](HANDOFF.md).

Definições pendentes: onde escolher serviços por profissional e se prontidão exige todos os serviços ou um caminho válido; mecanismo de sessão no mesmo segundo, tokens legados, cache e falha de consulta; fluxos/telas/Recebido hoje em UX. Proposta de segurança enviada anteriormente não é decisão aprovada. Não reinterpretar pedido genérico de continuidade como respostas.

Limite aprovado nesta retomada: um implementador por vez, revisão separada, teste focal durante ajuste e bateria completa no fechamento. Não redisparar matrizes já comprovadas. Nenhum agente ou teste de produto permanece em execução ao encerrar.

## Ambiente e limites

Desenvolvimento3000/PG55434; testes3101/PG55435, PostgreSQL160015 e37 migrations alinhadas. Docker Desktop/container existente iniciados nesta retomada sem reset. Sem seed global/demo/remoto/mensagens reais. Evidência privada desta rodada: Fechou/auditoria-20261104/cor-l1-close-20261107.

Recepção vê itens/preços/total/desconto/gorjeta para cobrar; gestão financeira somente gestora; profissional vê próprios ganhos. [Decisões](../specs/mvp-v3/DECISIONS.md). Storage, recuperação operacional da gestora, WhatsApp360dialog e piloto continuam separados e pendentes na fila.

Análise anterior de consumo está em auditoria-20261104/cor-l1-1507c12-20261106/USAGE.md:38,04M tokens brutos/291 chamadas na janela analisada, majoritariamente entrada reutilizada; não é fatura nem inclui esta retomada. Avaliação de custo posterior deve usar nova janela, sem repetir a auditoria nesta entrega.
