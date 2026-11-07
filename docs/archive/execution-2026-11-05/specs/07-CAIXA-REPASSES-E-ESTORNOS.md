---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-07 — Caixa diário, despesas, repasses e correções

Estado: especificado; detalhes de conferência D-02 pendentes. Prioridade: alta. Dependências: IMP-01/02/03/06/08.

## Evidência e escolha

BR-FIN-009 já separa caixa operacional por meio de pagamento e visão gerencial mensal. `fecharCaixa` hoje soma todo ledger; schema guarda apenas totalCentavos e data. Comissão reconhecida e repasse liquidado não são o mesmo fato econômico.
Alternativas: manter resumo do ledger com nome explícito ou construir conferência operacional prevista. Recomendação: cumprir BR-FIN-009, preservando registros antigos como resumo legado, sem reclassificar pagamentos antigos por suposição.

## Contrato

- Separar competência/resultado (receita, comissão gerada, despesa) de movimentação financeira (recebimento, repasse pago, saída); comissão provisionada não reduz caixa novamente ao reconhecer e liquidar.
- Dia operacional vem do fuso confirmado. Caixa agrupa meios já suportados; cartões são registrados como forma de recebimento, sem prometer saldo bancário disponível, antecipação ou conciliação de adquirente.
- Campos mínimos novos propostos: saldo inicial, entradas, saídas, esperado, valor informado e diferença por forma; moeda/centavos, data, fuso, instante de corte, usuário e IDs/versão dos movimentos incluídos. `esperado = inicial + entradas - saídas`; `diferença = informado - esperado`.
- Repasse/despesa requer descrição, valor e forma de saída quando for alimentar caixa; validar saldo de obrigação profissional separadamente de dinheiro disponível. Não bloquear automaticamente caixa negativo sem regra aprovada. Não inventar forma de pagamento dos registros antigos; usar não-classificado e sinalizar limitação.
- D-02 define conferência simples versus expandida e tratamento de saldo inicial. Até resposta, pode corrigir corte temporal e rotular resumo atual; não emitir conferência completa fictícia.
- Fechamento é snapshot imutável e idempotente. Proposta para lançamentos posteriores: manter aberto o próximo período, apontar movimento posterior ao corte e exigir ajuste auditável; não sobrescrever fechamento existente. Reabertura/revisão requer contrato aprovado de D-02. Unicidade atual salão/data é preservada até desenho explícito de revisões.
- Estorno é compensação de uma linha; UI explica alvo e impacto. Estornar repasse devolve obrigação a pagar; estornar linha de receita não equivale automaticamente a desfazer atendimento inteiro. Não adicionar estorno integral agregado sem regras próprias. Motivo e autor são auditáveis.
- Mostrar despesas, histórico de repasses, movimentos e ação de estorno em UI de gestora. Profissional vê apenas seu saldo/histórico autorizado, sem ações administrativas.

## Aceite

- AC-07.1: caso de recebimento R$100, comissão gerada R$60, repasse pago R$40 e despesa R$10: resultado por competência R$30, obrigação remanescente R$20, variação de caixa R$50 (considerando todas movimentações em dinheiro e saldo inicial zero). Não subtrair comissão duas vezes.
- AC-07.2: R$100 entrada/R$40 saída, inicial R$20 e informado R$75 → esperado R$80/diferença -R$5, se D-02 aprovar conferência expandida.
- AC-07.3: bordas temporais locais corretas; linhas após corte não mudam snapshot; corrida de fechamento gera um snapshot por regra definida.
- AC-07.4: retry de repasse/despesa/estorno não duplica; estorno duplo e cross-tenant negados; SQL comprova saldo/ledger compensatório. Registro legado sem forma não é silenciosamente classificado.

Read: financeiro, BR-FIN, schema, REM-001E. Write: módulo financeiro, rotas e UI; schema aditivo necessário para conferência expandida, com plano de compatibilidade, análise de dados e autorização de destino antes de aplicar. E2E-08; PostgreSQL cobre transação/concorrência e snapshot. Reversão preserva ledger/snapshots e desabilita novas ações incompatíveis; nenhuma exclusão física.
