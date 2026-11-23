---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ENV-A — Ficha Parametrizada de Ambiente e Runbook de Implantação do Piloto

**Data:** 2026-10-27
**Status:** Preparação local `READY`; execução em produção/staging `WAIT_ENVIRONMENT` (dependente de definição do destino e decisão `PILOT-SALON`).
**Regra de Segurança:** Nunca registrar senhas, chaves JWT, segredos de webhook ou `DATABASE_URL` com credenciais neste arquivo ou no Git. Valores sensíveis pertencem exclusivamente ao cofre/secret manager do ambiente.

---

## 1. Ficha Técnica por Destino (Parametrizada)

> Preencher uma instância desta ficha no canal privado de operação antes de executar `REL-A` (staging) ou `PIL-A` (produção piloto).

| Campo | Destino Local E2E (Verificado) | Staging Privado (`REL-A`) | Produção Piloto (`PIL-A`) |
| --- | --- | --- | --- |
| **Owner / Responsável** | Agente / Desenvolvedor local | `[PENDENTE: Thyago]` | `[PENDENTE: Thyago]` |
| **Salão / Tenant Alvo** | Fixtures sintéticas (`runId`) | Salão sintético de homologação | `[PENDENTE: Decisão PILOT-SALON]` |
| **Hostname / `APP_URL`** | `http://127.0.0.1:3101` | `[PENDENTE: https://staging...]` | `[PENDENTE: https://app...]` |
| **Commit / Tag Implantado** | `HEAD` da branch validada | `[PENDENTE: SHA verificado]` | `[PENDENTE: SHA verificado]` |
| **Runtime Node / Bun** | Node `>=22.x` / Bun `>=1.2.x` | Node `22.x` + Bun `1.2+` | Node `22.x` + Bun `1.2+` |
| **PostgreSQL Host / Porta / Versão** | `127.0.0.1:55435` (`PG 16.15`) | `[PENDENTE: host/cluster PG 16]` | `[PENDENTE: host/cluster PG 16]` |
| **Database / Schema** | `fechou_e2e` / `public` | `[PENDENTE]` | `[PENDENTE]` |
| **TLS / Cookie Secure** | HTTP loopback (`secure=false` dev) | HTTPS obrigatório (`NODE_ENV=production`) | HTTPS obrigatório (`NODE_ENV=production`) |
| **Cofre de Segredos** | `.env.e2e.local` (ignorado no Git) | `[PENDENTE: Secret Manager do host]` | `[PENDENTE: Secret Manager do host]` |
| **Modo de Comunicação (`DEC-025`)** | `FECHOU_WEBHOOK_DELIVERY_ENABLED=false` | `FECHOU_WEBHOOK_DELIVERY_ENABLED=false` | `[PENDENTE: false (manual/assistido) ou gateway aprovado]` |
| **Supervisão do Worker** | Sob demanda (`--once` / `--check`) | Processo supervisionado / cron `--once` | `[PENDENTE: systemd / container supervisor]` |
| **Política de Backup / RPO / RTO** | Ensaio descartável (`BKP-A`) | Snapshot pré-release obrigatório | `[PENDENTE: diário + pré-migração]` |

---

## 2. Variáveis de Ambiente Obrigatórias e Guardas

Nenhuma credencial pode ter fallback hardcoded em produção. Validar a presença das variáveis abaixo no ambiente antes do boot:

| Variável | Obrigatória | Descrição e Regra de Segurança |
| --- | :---: | --- |
| `NODE_ENV` | Sim | Definir como `production` no servidor standalone e no worker para ativar cookies `Secure` e desabilitar detalhes internos de erro. |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Sim | Origem canônica HTTPS usada para compor links públicos de agendamento/gestão (`/[slug]?bookingGrant=...`). |
| `DATABASE_URL` | Sim | String de conexão PostgreSQL (pooler/transacional) com TLS (`sslmode=require` em ambiente remoto). |
| `DIRECT_URL` | Sim | Conexão direta ao PostgreSQL usada exclusivamente por `npx prisma migrate deploy` e `pg_dump`. |
| `JWT_SECRET` | Sim | Segredo criptográfico forte (`>= 32 bytes` aleatórios) para assinatura de sessão e tokens de reserva pública. |
| `FECHOU_RATE_LIMIT_SECRET` | Recomendada | Segredo HMAC usado para pseudonimizar chaves de rate limit (`CID-C`). Se omitido, deriva de `JWT_SECRET`. |
| `FECHOU_WEBHOOK_DELIVERY_ENABLED` | Sim | Manter explicitamente `"false"` até que provedor, template, opt-out e destinatários do piloto estejam autorizados. |
| `FECHOU_WEBHOOK_URL` | Condicional | Exigida apenas quando `FECHOU_WEBHOOK_DELIVERY_ENABLED="true"`. Deve apontar para endpoint HTTPS autenticado. |
| `FECHOU_WEBHOOK_SECRET` | Condicional | Segredo de assinatura do webhook quando entrega externa estiver habilitada. |

---

## 3. Runbook Parametrizado de Implantação (`REL-A` / `PIL-A`)

### Passo 1 — Conferência de Identidade do Destino (Pre-flight)

Antes de qualquer migração ou deploy, confirmar que o banco alvo é o esperado e que o worker está pausado:

```bash
# 1. Conferir identidade do banco de dados (sem imprimir a URL com senha)
psql "$DIRECT_URL" -X -v ON_ERROR_STOP=1 -c "SELECT current_database(), current_schema(), current_user, inet_server_port(), version();"

# 2. Verificar status das migrações pendentes sem aplicá-las
npx prisma migrate status
```

### Passo 2 — Backup Pré-Mudança Obrigatório

Mesmo em staging ou primeiro deploy em salão com dados importados, gerar dump lógico antes de aplicar migrações:

```bash
# Executar backup lógico em arquivo fora do repositório público
pg_dump --format=custom --no-owner --no-privileges --file="/tmp/fechou-predeploy-$(date -u +%Y%m%dT%H%M%SZ).dump" "$DIRECT_URL"
```

### Passo 3 — Aplicação de Migrações e Build Standalone

Nunca usar `prisma db push` ou `prisma migrate reset` em staging ou produção:

```bash
# 1. Aplicar apenas migrações versionadas de forma aditiva
npx prisma migrate deploy

# 2. Gerar Prisma Client e compilar bundle standalone
npx prisma generate
npm run build
```

### Passo 4 — Subida da Aplicação e Verificação de Readiness

```bash
# 1. Iniciar servidor standalone (gerenciado por systemd/container/PM2)
NODE_ENV=production PORT=3000 bun .next/standalone/server.js

# 2. Verificar health público HTTP 200
curl -fsS "${APP_URL}/api/health"

# 3. Verificar readiness privado do worker e diagnóstico de backlog (OPS-A)
FECHOU_WEBHOOK_DELIVERY_ENABLED=false bun run scripts/communication-worker.ts --check
```

Critério para liberar tráfego:
- `GET /api/health` retorna `status: "ok"` e `database: "ok"`; em produção, a ausência de `SUPABASE_URL` ou `SUPABASE_SERVICE_ROLE_KEY` causa `503` e é identificada nos logs. A presença das variáveis não verifica acesso ao storage nem a existência dos buckets.
- `worker:communication:check` retorna `"status": "ok"`, `"deliveryMode": "disabled"` (ou `"enabled"` se autorizado) e `"state": "idle" | "ready" | "provider_disabled"` sem `"backlog_stalled"` ou `"attention_uncertain"`.

---

## 4. Protocolo de Importação Inicial e Reconciliação do Salão

1. **Classificação da Base Inicial:**
   - **Salão Novo (Base Vazia):** Criar conta gestora via fluxo normal (`/login` -> Cadastro -> `/onboarding`), configurar horários, cadastrar profissionais, serviços e réguas de comissão.
   - **Salão com Dados Legados:** Inventariar catálogo, profissionais/vínculos, clientes (sem usar telefone como chave única de fusão sem conferência), agendamentos futuros e saldos em aberto.
2. **Proibição de Ajustes Diretos no Ledger:**
   - Nunca executar `UPDATE` ou `DELETE` manual nas tabelas `Ledger`, `Pagamento`, `Comissao`, `SaldoProfissional` ou `idempotent_operations`.
   - Saldos transportados do controle anterior só entram após definição de `D-01` (fuso/corte) e `D-02` (conferência de caixa), por lançamento rastreável assinado pela gestora.

---

## 5. Procedimento de Rollback Não Destrutivo

Se qualquer verificação pós-deploy falhar ou se uma regressão for detectada durante a operação assistida:

1. **Pausar imediatamente o worker de comunicação** (parar o serviço `communication-worker` e garantir `FECHOU_WEBHOOK_DELIVERY_ENABLED=false`) para evitar consumo de eventos durante o retorno.
2. **Retornar o binário/container da aplicação** para o SHA anterior validado.
3. **Preservar integralmente o banco de dados:**
   - Não apagar eventos da `DomainEventOutbox`, recibos de `idempotent_operations` nem registros do `Ledger`.
   - Como as migrações seguem política estritamente aditiva (`OPS-03`), o código do SHA anterior permanece compatível com o schema.
4. **Quando usar Restore Completo (`BKP-A`):**
   - Exclusivamente em caso de corrupção física/infraestrutura, restaurando em **novo destino isolado**, reconciliando contagens/somas monetárias antes de comutar `DATABASE_URL`/`DIRECT_URL`, sem sobrescrever a origem antes da auditoria.
