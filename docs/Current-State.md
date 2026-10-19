---
title: Fechou - Current State
type: reference
status: current
knowledge_kind: fact
project: Fechou
area: cross-cutting
updated: 2026-10-19
source_of_truth: codebase
---

# Estado factual do código

> **Objetivo:** Registrar a árvore integrada após a fundação shared e sua remediação, separando implementação, arquitetura alvo e validação local. O cursor de retomada está em [STATE.md](execution/STATE.md).

## Revisão e arquitetura

Base `cab9feb`, fundação `5e8ef2f`, remediação `a18b0c4` e integração `68ff572`. Consulte o HEAD atual antes de usar este inventário.

- Monolito Next.js/React/TypeScript, Prisma/PostgreSQL, Tailwind v4, build standalone e Caddy.
- O `package.json` declara faixas (`next ^16.1.1`, `react ^19.0.0`, `prisma ^6.11.1`); o `package-lock.json` resolve Next **16.3.0**, React **19.2.7**, Prisma **6.19.3** e Vitest **4.1.10**. Não confundir faixa declarada com versão instalada.
- `src/shared/` implementa infraestrutura monetária, transação Serializable com retry, tempo civil, erros, HTTP/tenant e barramento de eventos em memória.
- `src/lib/{db,prisma-retry,agenda-time}.ts` são compatibilidade por re-export. O adaptador monetário foi movido para `src/shared/db/client.ts`.
- `src/domain/comissao/ComissionEngine.ts` continua sendo o motor de fechamento; `src/lib/calcFatias.ts` ainda existe como legado.
- `src/modules/` ainda não existe. Os seis subdomínios são arquitetura alvo; Waves 2 a 6 não foram executadas.

## Superfícies, dados e segurança

- Gestora, portal profissional e agendamento público implementados. Há 15 páginas e 38 Route Handlers.
- As rotas `/api` e `/api/debug` foram removidas. Há 36 rotas legadas com import direto do banco na catraca.
- O schema possui 16 modelos e cinco migrations versionadas. Dinheiro é persistido em centavos e percentuais em basis points.
- O middleware valida JWT, aplica RBAC e substitui headers internos pelo contexto verificado.
- Novos convites usam `signInviteToken`/`verifyInviteToken`, com propósito separado da sessão. `verifyToken` rejeita convites; o aceite também rejeita profissional inativa.
- Isso não significa que o login de profissional inativa foi corrigido: o login ainda não carrega a relação para checar `ativo`.
- A validação completa do adicional no vínculo de upsell, a concorrência de reagendamento/bloqueios, a gorjeta no saldo, o link pessoal e a extração modular continuam pendentes.

## Transações e eventos

- Criar agendamento interno e público declara Serializable; fechar atendimento e pagar saldo continuam com retry sem isolamento explícito.
- Há três exceções na catraca transacional, incluindo `auth/register`. A divergência com as duas exceções do plano original precisa de reconciliação.
- `InProcessDomainEventBus` captura falhas de listeners, mas não persiste eventos, não implementa Outbox e não garante recuperação após queda.
- `MensagemDisparo`, campanhas, gateway Webhook e módulos de retenção/comunicação ainda são propostas de implementação.

## Testes e infraestrutura

- 38 arquivos de teste: 37 suítes passaram e uma suíte PostgreSQL foi pulada; 355 testes PASS e três SKIP na consolidação.
- 12 testes de arquitetura passaram. São verificações estáticas com limitações reproduzidas; não comprovam isolamento PostgreSQL ou ausência de todas as dependências proibidas.
- TypeScript, lint e build local passaram. O aviso de migração futura de `middleware` para `proxy` permanece.
- O CI possui job de qualidade e integração PostgreSQL 16; sua configuração não é evidência de que um run remoto desta revisão passou.
- Nenhum teste real de PostgreSQL, migration, staging ou deploy foi executado nesta consolidação. Não há nova alegação sobre disponibilidade do banco de produção.
- `scripts/bootstrap.sql` foi preservado como legado divergente; as migrations Prisma são a fonte executável de evolução de schema.

## Continuidade

A documentação agora faz parte do mesmo repositório que o código. Leia [INDEX.md](INDEX.md), [STATE.md](execution/STATE.md), [HANDOFF.md](execution/HANDOFF.md) e [auditoria](execution/AUDIT-2026-10-19.md). **Revisar o [contrato REM-001E](execution/REM-001E.md) antes da implementação.** O prompt foi fornecido na retomada e confirma DA-01.A; REM-001E, REM-001D e WP-002 continuam suspensas. Os contratos anteriores completos REM-000/REM-001/REM-001D não foram recuperados; não inferir aceite a partir de nomes de testes. A revisão atual é documental e não modifica o estado de runtime descrito acima.

O inventário anterior, anterior à fundação shared, permanece no histórico Git de `68ff572`.

## Atualização de infraestrutura local — 2026-10-19

PostgreSQL exclusivo do Fechou preparado em `127.0.0.1:55433/fechou_test`, com cinco migrations existentes aplicadas e três testes de persistência aprovados. Consulte [Local-Database.md](Local-Database.md). Isso atualiza a indisponibilidade local citada nos snapshots anteriores; não implementa Outbox. No MCP, o Supabase Fechou consta `INACTIVE` e a consulta SQL somente leitura deu timeout; nenhuma mudança remota foi feita.
