---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-12 — Operação verificável, desempenho e impacto

Estado: especificado; ativação de ambiente real não autorizada. Prioridade: média, gate de operação publicada.
Dependências: IMP-01/03/07/09/10; instrumentação inicial pode começar antes.

## Evidência e escolha

Há worker recorrente, health e runner com proteção de destino. Listagem de clientes/fila carrega conjuntos sem paginação; campanha itera base em transação; listagem de mensagens limita 200 sem continuidade. Não houve benchmark representativo nem prova de operação publicada nesta auditoria.
Alternativas: otimização especulativa ou medir consultas/jornadas e intervir em gargalos. Recomendação: baseline reproduzível e limites explícitos antes de cache/infra nova.

## Contrato

- Logs estruturados de operação/worker com correlationId, escopo, duração, status, contagem e código de erro. Sem senha, JWT, cookie, grant, segredo webhook, corpo de mensagem ou contato completo. Identificadores de tenant/ator tratados como dados privados e acesso restrito.
- Medir idade do evento pendente mais antigo, atraso de lembrete, falhas/retries/leases expirados e resultados incertos. Painel operacional distingue fila parada, bloqueio de regra e indisponibilidade do provedor.
- Runbook do worker: comando, runtime Bun instalado/versionado (script atual usa Bun), envs, lista de tenants, intervalo, concorrência, restart supervisionado, shutdown gracioso, health e procedimento de pausa/reconciliação. Não iniciar cron/daemon de produção nesta entrega documental.
- Health público não expõe segredos/URL/identidade interna. Readiness operacional privada verifica dependências; indisponibilidade não deve consumir tentativas externas indefinidamente.
- Paginação com cursor/ordem estável e filtros tenant em clientes, histórico, mensagens e campanhas; migrar todos consumidores ao mesmo tempo ou manter compatibilidade. Limitar lote de campanha/worker, evitar transação de duração proporcional à base inteira; checkpoint e recibo por lote preservam deduplicação.
- Benchmark sintético proposto: 2 tenants, 10 mil clientes/tenant, 50 mil reservas/tenant e 10 sessões concorrentes; ambiente/CPU/RAM/versões publicados no relatório privado. Medir p50/p95, erros, contagem de queries e memória, sem envio externo. Orçamentos iniciais propostos: p95 de leitura paginada <500ms e comando local <1s, excluindo gateway; calibrar após baseline, sem apresentar como SLA contratado.
- Métricas de produto: cadastro concluído/tentativas, primeira reserva por novo salão, sucesso/tempo de reserva, fechamento e repasse, erro/abandono por etapa. Definir denominador, janela, distinção de retry e runId sintético; sem capturar valores/PII de formulários por padrão. Resultados iniciais locais não representam retenção comercial.
- Backup/restore: testar restauração em destino descartável diferente, comparar contagens/invariantes e tempo; plano de compatibilidade de migrations aditivas. Supabase remoto/publicação depende autorização explícita. Nenhum teste de restore sobre banco em uso.
- Deploy futuro exige configuração de segredos, fuso/dados legados, banco validado, gates E2E, prova de restore, supervisão do worker e plano de reversão para versão compatível.

## Aceite

- AC-12.1: parar worker local controlado provoca diagnóstico de backlog; retomar recupera sem duplicata local, respeitando tenants e limites.
- AC-12.2: inspeção de logs/artefatos não encontra segredos/contatos; correlationId permite rastrear comando→recibo→evento→consumo sem expor conteúdo.
- AC-12.3: paginação não perde/duplica linhas em ordenação estável; benchmark é reproduzível, registra baseline e regressões. Divergência de orçamento precisa ação explícita, não PASS omitido.
- AC-12.4: restauração em outro destino recupera dados/invariantes sem tocar origem; runbook registra evidência e limites. Sem autorização de infraestrutura, critério permanece pendente.

Read: worker, runner, CI, DEVSECOPS e módulos afetados; write: observabilidade/consultas/worker/runbook/tests e configuração local. Novas dependências/serviços só com justificativa após medição. Reversão pausa processamento, preserva eventos/recibos e retoma por checkpoint; não remove registros para reduzir backlog.
