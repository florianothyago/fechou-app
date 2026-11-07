---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# OPS-02 — Prova de jornada, operação e limites medidos

Base ee09ad4. Fonte IMP-10/11/12, E2E-01..12, T-01..10. Harness e quatro E2E de autenticação existem; NÃO recriá-los. Dono QA possui `tests/e2e/**` e relatório de evidências; helpers compartilhados de fixtures/runner/CI têm integrador exclusivo OPS-01. Instrumentação de módulos só por seu dono, fora de concorrência com CORE/ARC.

## Fatias

- **QA-A inventário/contratos:** vincular cada AC original e novo a caso/nome de teste real, resultado, comando, SHA e limites. Unidades puras provam política, PostgreSQL prova persistência/recibo/constraint/concorrência, browser prova interação, validação humana prova operação percebida. O mesmo número global não conclui todos os ACs. `TRACEABILITY.md` é ponto inicial de auditoria, não aceite.
- **QA-B navegador por jornada:** criar arquivos `catalog-onboarding.spec.ts`, `booking-public.spec.ts`, `agenda-operations.spec.ts`, `closing-finance.spec.ts`, `crm.spec.ts`, `time-accessibility.spec.ts`. Dois tenants/gestores/profissionais, login real, grants obtidos pelo fluxo real, espera por estado/response. Desconexão simula só transporte depois do commit; não substituir saldo/evento por mock. Cleanup apenas runId. Testes de banco e navegador executados sequencialmente no mesmo destino; builds únicos por lote. Portas 55432/33/34 e preview alheio não são reutilizadas silenciosamente. Novas sessões precisam de runner/config/destino próprios.
- **QA-C acessibilidade/operação:** teclado/foco/Escape/status persistente, viewport360px/desktop, reflow320CSSpx e zoom200%, contrastes das jornadas. Axe não é aceite humano; fazer ensaio moderado com gestora/profissional do salão e registrar tarefa, erro, assistência, conclusão e ajuste. Sem alegar Safari/iOS real a partir de viewport Chromium.
- **OPS-A worker/logs:** correlationId não sensível por operação, durações/status/contagem/erro, nenhuma senha/JWT/grant/secret/telefone/conteúdo. Medir idade de evento pendente, leases expirados, retries/incerteza e distinguir parado/bloqueado/provedor indisponível. Readiness privado além de health público mínimo. Supervisão/shutdown/restart/pausa/reconciliação em runbook, primeiro em ambiente local controlado.
- **OPS-B volume:** paginação/cursor estável em clientes/histórico/mensagens/campanhas com migração compatível de consumidores; lotes limitados de campanha/worker, sem transação proporcional a toda base. Provar sem perda/duplicação entre páginas, tenant e ordem. Schema/índices pertencem DB integrador; código de consulta ao dono do módulo. Fazer medição antes de cache/serviço novo.
- **OPS-C benchmark:** baseline sintético repetível com volume da operação piloto confirmado e cenário de stress do IMP-12 (2 tenants/10 mil clientes/50 mil reservas/10 sessões) claramente separados. Publicar ambiente/CPU/RAM, queries, p50/p95, erros e memória. Orçamentos de IMP-12 são propostos, não SLA nem garantia comercial. Desvio precisa ação/limite explícito; piloto não recebe PASS silencioso se medição faltar.

## Aceites e entrega

AC-OPS2.1: E2E-01..12 e T-01..10 aplicáveis mapeados; casos não executados/falhas/retries/SKIP aparecem separadamente. AC-OPS2.2: parar/retomar worker local diagnostica backlog e recupera sem duplicata local, com gateway apenas localfake. AC-OPS2.3: inspeção de logs/traces sanitizados e correlationId passa; nenhum arquivo sensível versionado. AC-OPS2.4: paginação/lotes e medição reproduzíveis; nenhum resultado sintético tratado como retenção/vendas.

Reporte AC-10.1..4/11.1..4/12.1..4 individualmente. Gate de release inclui evidências do piloto/restore e decisões pendentes, não só estes testes. Rollback de observabilidade mantém eventos/recibos e não reinicia todos os consumptions para ocultar backlog.

> Execute a única fatia/jornada atribuída, sem mudar backend para satisfazer teste. Se encontrar defeito, produza reprodução mínima e devolva ao dono do módulo. Não duplicar harness, fixture global, fila de envio real ou banco de outra sessão. Entregue matriz AC→teste→resultado→limite com SHA e destino verificado.
