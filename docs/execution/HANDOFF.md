---
title: Última passagem de bastão
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Última passagem de bastão

> **Objetivo deste documento:** retomar depois da implementação dos quatro complementos QA sem encerrar as CORs/achados que continuam pendentes.

## Handoff #064 — 2026-11-06

- Pedido de Thyago: detalhar complementos, atualizar specs e implementar. Escopo inferido do antecedente imediato: consentimento persistido, histórico após inativação, recorrências/CSV e métricas/proveniência. Não implementar políticas abertas COR-01/04 ou UI/UX.
- Criadas QAX-01..04, [plano encerrado](../specs/mvp-v3/corrections/QA-EXTENSIONS-IMPLEMENTATION.md) e [relatório de execução](../quality/QA-EXTENSIONS-2026-11-06.md). QA-EXTENSIONS e quatro QAXs done na fila com evidência. CORs permanecem separadas.
- Novos testes: qa-consentimento6 casos, qa-historico-inativacao7 e qa-recorrencias-csv4 na pasta integration; audit-provenance3 casos. Consentimento usa handlers/fachadas reais, SQL de aceite/escopo e projeção sem financeiro da recepção. Histórico preserva pagamento/ledger/saldo/recibo e disputa inativação/reserva no banco.
- RED real encontrado em despesas: appendEvents sem registro pai em idempotent_operations violava FK e revertia lançamento. Fix em PrismaDespesasV3 cria reconhecimento interno v1 nonmonetary antes do evento na mesma tx; fingerprint SHA-256 e ator. Não introduz idempotência HTTP. REC-01 confere joinSQL; REC-02 reverte despesa/operação/evento e retoma sem duplicar.
- Proveniência usa SHA real, dirty e scriptHash; três testes em repo temporário e seis fixtures E2E conferidos. Coverage inclui todo src TS/TSX, excluindo testes/declarações. Novo test:integration:e2e usa guardas do runner55435 e migrate status sem aplicar migrations; -t permite seleção por nome.
- Gates: arquitetura21 PASS; coverage/suíte comum1104 PASS/98 SKIP em48,72s; integração101 PASS/0 SKIP em20,17s; tipos/lint/build PASS. Não somar101 com1104:98 opt-in e3 comuns. Coverage70,18% linhas/61,02% branches; métricas completas por área no relatório, sem PG/Playwright instrumentados ou threshold inventado.
- E2E novo13 PASS/5 FAIL em58,5s, mesmos cinco detectores/nove achados anteriores. Oito E2E preexistentes passaram. Sem fingir aceite do MVP; nenhum AUD foi encerrado.
- Revisão independente somente leitura (skill de execução/revisão): Critical0 Important0; Minor deferred: caminho adicional ao runner seleciona união com tests/integration, não restringe a arquivo. Uso focal documentado via -t. Sem implementação paralela.
- Decisões técnicas registradas: usar branch dedicada atual sem nova worktree após limpeza; cliente inativa é fixture direta pois falta comando; CSV não ganha colunas textuais não contratadas. Custos/limites: não há prova da jornada API de inativação da cliente nem de CSV detalhado; CORs/aceiteglobal continuam abertos.
- Evidências privadas em Fechou/auditoria-20261104/qax-0119150-20261106; navegador execucao-mw5fso13-2aa62cff. SHA0119150 com dirty=true durante execução e hash do script conferidos. Logs em /tmp/fechou-qax-*.log; relatório diferencia intermediários de resultado final. next-env.d.ts gerado restaurado; CLAUDE.md preexistente preservado.
- Sem schema/migration, seedglobal, demo55434, banco remoto, mensagens reais, merge/push/deploy. O padrão do evento de caixa requer a regressão PG já prevista em COR-02 FIN-08; não declarar caixa inteiro aprovado pelo fix de despesas.

Próxima ação: continuar COR-02/03/05 no escopo autorizado e esclarecer COR-01/04; só depois integração funcional e UI/UX. A autorização atual não fornece respostas às políticas abertas. Conferir fila e spec específica antes de corrigir.

[Handoff #063 e diagnóstico QA](../archive/execution-2026-11-05/HANDOFF-063.md).
