---
date: 2026-10-12
updated: 2026-10-19
type: note
tags: ["note", "legacy-import", "fechou", "backlog"]
ai-first: true
project: "[[wiki/projects/Fechou|Fechou]]"
related-projects: ["[[wiki/projects/Fechou|Fechou]]"]
related-people: ["[[wiki/entities/Thyago|Thyago]]"]
source_snapshot: "[[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Backlog - 6a6270de]]"
source_path: 02-Projects/Fechou/Product/Backlog.md
source_hash: 6a6270de1b1d1895b162e672784d069003ed4e09d9cee236d23d99b43af97364
freshness: snapshot
legacy_type: backlog
legacy_status: current
legacy_source_date: '2026-08-09'
title: Backlog
aliases: ["Backlog", "Fechou - Backlog"]
migration_status: migrated-historical
---

## For future agent
This note tracks the macro backlog for [[wiki/projects/Fechou|Fechou]]. On 2026-10-19, it was updated following the full architectural audit and approval of [[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]]. Active technical execution waves live in `file://docs/TAREFAS.md`. The original 2026-08-09 snapshot is preserved below for historical provenance.

# Fechou - Backlog

> **Objetivo deste documento:** Registrar as pendências macro de engenharia e produto do projeto **Fechou** no Vault, conectando-as às ondas priorizadas de execução técnica em `file://docs/TAREFAS.md` e aos gates de go-live ([[wiki/decisions/Fechou - DEC-001 - PASS local não equivale a prontidão produtiva|DEC-001]] e [[wiki/decisions/Fechou - DEC-002 - Gates obrigatórios antes de go-live|DEC-002]]).

---

## Atualização de Auditoria Arquitetural (2026-10-19)

### Concluído até 2026-10-19
- Conversão monetária para centavos (`Int`) e basis points (`Int`) no schema [[wiki/entities/Prisma|Prisma]] e adaptador `src/lib/db.ts`.
- Criação de constraints financeiras não-negativas e coluna `duracao_minutos` em migrations versionadas (`prisma/migrations`).
- Healthcheck `/api/health` com verificação `SELECT 1` no [[wiki/entities/PostgreSQL|PostgreSQL]] e pipeline CI (`.github/workflows/ci.yml`) com job de integração PostgreSQL 16.
- Auditoria arquitetural completa do repositório e aprovação do padrão organizacional **Monolito Modular com Camadas Clean/Hexagonal por Subdomínio** ([[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]]).
- Sincronização de toda a documentação técnica (`docs/*`, `AGENTS.md`, `DEVSECOPS.md`) e de produto no Vault.

### Pendências Priorizadas (Detalhadas em `docs/TAREFAS.md`)
1. **Onda 1 - Fundação `DEC-024` (`src/shared/` + Guardas Arquiteturais):** estruturar `src/shared/` e testes de fronteira modular (`tests/arquitetura-modular.test.ts`).
2. **Onda 2 - Módulos Core (`financeiro` e `agenda`) e Concorrência `Serializable`:**
   - Passar `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` em `fecharAtendimento`, `pagarSaldoProfissional`, `reagendar` e `criarBloqueio`.
   - Aposentar o código morto `src/lib/calcFatias.ts` e unificar as rotas duplicadas de bloqueio de horário.
   - Padronizar horário civil UTC em `/api/historico`, `/api/resumo` e `/api/clientes/[id]/historico`.
3. **Onda 3 - Módulos `catalogo`, `identidade`, `clientes` e Segurança Multi-Tenant:**
   - Corrigir IDOR cross-tenant de `adicionalId` em `POST /api/servicos/upsell`.
   - Isolar o propósito do JWT de convite (`purpose: 'invite'`) do JWT de sessão (`purpose: 'session'`) e validar `profissional.ativo === true` no login e aceite de convite.
4. **Onda 4 - Frontend e Gates de Go-Live (`DEC-001` e `DEC-002`):**
   - Corrigir o botão de copiar Link Pessoal no Portal Profissional para `/${slug}/agendar?profissional=${id}` (`DEC-022`).
   - Alinhar a geração de convite na UI da gestora (`DEC-023`) e sanear a página `/dashboard` e duplicações entre `/cadastros` e `ConfigDrawer`.
   - Comprovar testes integrados de concorrência e isolamento entre dois tenants em [[wiki/entities/PostgreSQL|PostgreSQL]] real e staging autenticado.

---

## Historical source content (Snapshot original de 2026-08-09)

## Proposito

Registrar trabalho futuro do Fechou que nao pertence ao Current Task.

## Resolvido

- Memory Recovery do Fechou concluido.
- Product preenchido com verdades funcionais verificadas.
- Business-Rules preenchido com regras funcionais verificadas.
- Technical e Architecture preenchidos com verdades tecnicas verificadas.

## Pendencias atuais

- Validar repo canonico sujo.
- Validar estado `main` ahead 3.
- Validar testes, build, servidor e banco real.
- Validar migracoes Prisma que apareciam deletadas no worktree.
- Corrigir onboarding por convite: alinhar autorização da página `/aceitar-convite` com as APIs públicas. Evidência histórica arquivada; validar no repositório antes de executar.
- Corrigir conflitos de agenda com bloqueios e concorrência real; adicionar teste PostgreSQL/staging.
- Substituir `Float` em valores financeiros e validar entradas não negativas no fechamento/pagamento.
- Formalizar `prisma migrate deploy`, bootstrap, backup/restore e rollback de produção.
- Criar healthcheck com dependência de banco, revisar pooling/tenancy e executar E2E autenticado em staging.

## Regra

- Itens de Backlog devem apontar evidencia ou fonte quando forem derivados de problema real.

Evidência preservada: [[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Backlog - 6a6270de|Fonte local integral]]. O registro original mantém data, autoria e limites históricos.
