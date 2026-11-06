---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../../execution/README.md).

# BKP-A — Evidência de Ensaio Local de Backup e Restore (`AC-OPS3.2`)

**Data:** 2026-10-27
**Script executável:** [`scripts/pilot-restore-rehearsal.mjs`](../../../../../scripts/pilot-restore-rehearsal.mjs)
**Comando:** `node scripts/pilot-restore-rehearsal.mjs`
**Escopo:** Ensaio automatizado de `pg_dump` $\rightarrow$ `CREATE DATABASE` isolado $\rightarrow$ `pg_restore` $\rightarrow$ reconciliação de contagens e invariantes monetárias/recibos/Outbox no container descartável PostgreSQL 16.15 (`127.0.0.1:55435`).

---

## 1. Guardas de Segurança Verificadas Antes de Qualquer Escrita (`AC-OPS3.1`)

1. **Verificação de Identidade do Container:**
   - Confere via `docker inspect` que o container pertence ao projeto `fechou-e2e-20261020`, possui as labels `io.fechou.disposable=true` e `io.fechou.e2e=true`, e está vinculado exclusivamente ao loopback `127.0.0.1:55435`.
2. **Isolamento Estrito entre Origem e Destino (`AC-OPS3.2`):**
   - A base de origem (`fechou_e2e`) **nunca** é alvo de `pg_restore`.
   - Para cada `runId`, um banco efêmero distinto (`fechou_restore_<run_id>`) é criado no mesmo cluster descartável, recebe o restore via `pg_restore --no-owner --no-privileges --exit-on-error`, é auditado via `PrismaClient` dedicado e removido no bloco `finally` (`DROP DATABASE ... WITH (FORCE)`), preservando a origem intacta.
3. **Ausência de Segredos no Relatório:**
   - Credenciais são lidas localmente de `.env.e2e.local` em memória; o output JSON registra apenas host/porta/database, ID truncado do container, métricas de tempo e somas financeiras em centavos.

---

## 2. Resultado da Execução Real (`runId: mvr8klem-e738d2`)

```json
{
  "status": "ok",
  "executedAt": "2026-10-27T22:07:27.782Z",
  "runId": "mvr8klem-e738d2",
  "container": "82b4c29b7f62",
  "postgresVersionNum": "160015",
  "sourceTarget": "127.0.0.1:55435/fechou_e2e",
  "restoreTarget": "127.0.0.1:55435/fechou_restore_mvr8klem_e738d2",
  "sourcePreserved": true,
  "timingsMs": {
    "pgDumpMs": 134,
    "pgRestoreMs": 363,
    "totalRecoveryMs": 497
  },
  "counts": {
    "salons": 1,
    "users": 1,
    "professionals": 1,
    "services": 1,
    "customers": 1,
    "appointments": 1,
    "payments": 1,
    "commissions": 1,
    "beneficiaries": 2,
    "balances": 1,
    "ledger": 2,
    "outbox": 1,
    "receipts": 1
  },
  "invariantsMatch": true,
  "monetaryInvariantsCents": {
    "paymentServicesCents": 20000,
    "paymentTipsCents": 3000,
    "paymentTotalCents": 23000,
    "commissionItemCents": 20000,
    "beneficiarySplitCents": 23000,
    "balancePayableCents": 13000,
    "ledgerNetCents": 36000
  }
}
```

---

## 3. Invariantes Reconciliadas entre Origem e Destino Restaurado

| Entidade / Invariante | Origem (`fechou_e2e`) | Destino Restaurado (`fechou_restore_*`) | Status |
| --- | ---: | ---: | :---: |
| Contagem de registros por tabela (`Salon`, `Usuario`, `Profissional`, `Servico`, `Cliente`, `Agendamento`, `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `SaldoProfissional`, `Ledger`, `DomainEventOutbox`, `IdempotentOperation`) | 15 registros escopados | 15 registros escopados | PASS |
| `Pagamento` (`valorServicos` / `valorGorjeta` / `valorTotal` em centavos) | `20000` / `3000` / `23000` | `20000` / `3000` / `23000` | PASS |
| `Comissao` (`valorItem`) e `ComissaoBeneficiario` (`soma das fatias`) | `20000` / `23000` | `20000` / `23000` | PASS |
| `SaldoProfissional` (`saldoAPagar` em centavos) | `13000` | `13000` | PASS |
| `Ledger` (soma líquida dos movimentos em centavos) | `36000` | `36000` | PASS |
| `DomainEventOutbox` (`eventId`, `eventType`, `aggregateId`, `payload` JSON) | Idêntico byte a byte | Idêntico byte a byte | PASS |
| `IdempotentOperation` (`operationScope`, `operationId`, `requestFingerprint`, `result` JSON) | Idêntico byte a byte | Idêntico byte a byte | PASS |
| Integridade da base de origem após o restore | Inalterada (`sourcePreserved: true`) | Limpeza escopada concluída | PASS |

---

## 4. Limites Explícitos (`OPS-03`)

- Este ensaio comprova a integridade lógica do schema Prisma, das constraints PostgreSQL 16 e do procedimento `pg_dump --format=custom` $\rightarrow$ `pg_restore` em destino separado (`497 ms` locais).
- **Não substitui** a configuração de backup gerenciado, retenção criptografada e teste de RPO/RTO na infraestrutura de produção real (`REL-A` / `PIL-A`), que permanecem dependentes do provisionamento do ambiente autorizado.
