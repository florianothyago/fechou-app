---
id: WORKER-RUNBOOK
status: verified_local
date: 2026-10-27
owner: OPS-A
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# Runbook Operacional — Worker de Comunicação (`scripts/communication-worker.ts`)

## 1. Papel e Fronteira Arquitetural

O worker de comunicação consome eventos da tabela `domain_event_outbox` (`consumer_id = 'comunicacao-v1'`) e processa mensagens elegíveis de `mensagens_disparo` por salão (`salonId`), em lotes limitados (`batchSize` padrão `25`, máximo `4` lotes por salão por ciclo).

- **Sem envio externo acidental:** O envio HTTP externo permanece desabilitado por padrão (`FECHOU_WEBHOOK_DELIVERY_ENABLED='false'`). Quando um salão não possui `webhookUrl` configurado, as mensagens elegíveis são convertidas para canal `WHATSAPP_LINK` com `waMeUrl` sem acionar rede.
- **Revalidação no momento do envio (`CRM-A` / `ARC-04`):** Antes de adquirir lease de envio (`claimMessageOnTx`), o worker revalida na transação serializável se o cliente continua ativo, sem `optOutComunicacao`, com mesmo telefone normalizado e se o agendamento/evento de origem não foi cancelado ou superado.

## 2. Privacidade e Sanitização de Logs (`AC-OPS2.3`)

Todos os eventos emitidos pelo worker passam por `formatSanitizedWorkerLog`:

- **Campos permitidos:** `event`, `correlationId`, `timestamp`, `salonId`, `durationMs`, `status`, `processados`, `enviados`, `falhas`, `tenantErrors`, `errorCode` e `backlog` (contagens e idades em milissegundos).
- **Campos estritamente proibidos (filtrados por denylist):** `senha`, `password`, `jwt`, `token`, `accessToken`, `grant`, `secret`, `webhookSecret`, `telefone`, `telefoneDestino`, `phone`, `conteudo`, `content`, `waMeUrl`.

## 3. Modos de Execução e Readiness Privado

### 3.1 Readiness Privado e Diagnóstico de Backlog (`--check`)

Verifica conectividade com o PostgreSQL e consolida o diagnóstico de backlog de todos os salões sem executar envios:

```bash
FECHOU_WEBHOOK_DELIVERY_ENABLED='false' bun run scripts/communication-worker.ts --check
```

O comando imprime um evento JSON `communication_worker_readiness` contendo:
- `pendingEventsCount`: eventos no Outbox ainda não concluídos e com `< 5` tentativas;
- `oldestPendingEventAgeMs`: idade em milissegundos do evento pendente mais antigo (`null` se fila vazia);
- `expiredEventLeasesCount`: consumos em `PROCESSANDO` cujo `lease_until` expirou;
- `dueWebhookMessagesCount`: mensagens `WEBHOOK` prontas para tentativa;
- `expiredMessageLeasesCount`: mensagens em `PROCESSANDO` cujo `lease_until` expirou;
- `uncertainMessagesCount`: mensagens com `resultado_incerto = true` (timeout/queda de conexão após disparo);
- `retryableFailedMessagesCount`: mensagens `FALHOU` com `resultado_incerto = false` e `attempts < 5`;
- `blockedMessagesCount`: mensagens bloqueadas por regra (`BLOQUEADO_REGRA`).

### 3.2 Drenagem Única Controlada (`--once`)

Executa exatamente um ciclo completo por salão e encerra o processo:

```bash
FECHOU_WEBHOOK_DELIVERY_ENABLED='false' bun run scripts/communication-worker.ts --once
```

### 3.3 Supervisão Contínua

Executa em loop com intervalo configurável (`FECHOU_COMMUNICATION_WORKER_INTERVAL_MS`, mínimo `1000` ms, padrão `5000` ms) e responde a `SIGINT`/`SIGTERM` abortando o ciclo seguinte com desconexão limpa do Prisma:

```bash
FECHOU_WEBHOOK_DELIVERY_ENABLED='false' \
FECHOU_COMMUNICATION_WORKER_INTERVAL_MS='5000' \
bun run scripts/communication-worker.ts
```

## 4. Classificação de Estado Operacional (`classifyCommunicationBacklog`)

| Status (`operationalStatus`) | Condição | Ação Operacional |
| --- | --- | --- |
| `idle` | Sem eventos pendentes, sem mensagens devidas e sem incerteza | Nenhuma ação necessária |
| `ready` | Há eventos ou mensagens prontas dentro da janela normal | Worker drenará no próximo ciclo |
| `provider_disabled` | Há mensagens `WEBHOOK` prontas, mas `FECHOU_WEBHOOK_DELIVERY_ENABLED=false` | Comportamento esperado em ambiente local/homologação; se em produção com provedor aprovado, habilitar flag ou limpar `webhookUrl` para usar `WHATSAPP_LINK` |
| `backlog_stalled` | Existem leases expirados (`expiredEventLeasesCount > 0` ou `expiredMessageLeasesCount > 0`) ou evento pendente com idade `>= 120000 ms` | Verificar se o processo do worker parou; retomar com `--once` (leases expirados com `< 5` tentativas são retomados automaticamente com novo `leaseOwner` sem duplicar `chaveIdempotencia`) |
| `attention_uncertain` | `uncertainMessagesCount > 0` (`resultado_incerto = true`) | **Não reenviar automaticamente.** Conferir no provedor/destinatário se a mensagem foi entregue antes de qualquer ação manual |

## 5. Procedimento de Parada, Retomada e Reconciliação (`AC-OPS2.2`)

1. **Pausa / Shutdown Gracioso:** Enviar `SIGTERM` ou `SIGINT` ao processo. O worker aguarda a conclusão do lote transacional corrente e fecha a conexão com o banco.
2. **Recuperação após Queda no Meio do Ciclo:**
   - Se o worker caiu durante o planejamento de um evento (`outbox_consumptions.status = 'PROCESSANDO'`), após `30s` (`lease_until <= now`) o próximo ciclo readquire o evento (`attempts + 1`) e executa `upsertHook` idempotente por `(salonId, chaveIdempotencia)`. Nenhuma mensagem duplicada é criada.
   - Se o worker caiu antes de chamar o gateway HTTP (`mensagens_disparo.status = 'PROCESSANDO'`), após `30s` o próximo ciclo readquire a mensagem, revalida elegibilidade e tenta o envio com o mesmo `Idempotency-Key`.
   - Se a falha ocorreu **durante/após** a requisição HTTP (timeout ou reset de socket), o worker grava `resultado_incerto = true` e `next_attempt_at = null`, impedindo retry automático para evitar disparo duplicado ao cliente.
