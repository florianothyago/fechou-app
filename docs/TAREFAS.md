---
tags: [fechou, tarefas, backlog, roadmap, waves, dec-024, dec-025]
created: 2026-07-21
updated: 2026-10-19
status: vigente
---

# TAREFAS.md — Plano de Implementação em 6 Waves (Migração Modular + Correção Estrutural)

> **Nota para Agentes (`2026-10-19`):** Os pacotes de trabalho detalhados com `Read Context`, `Write Scope` e `Definition of Done` estão em [`docs/execution/WORK-PACKAGES.md`](execution/WORK-PACKAGES.md) e o progresso em tempo real está em [`docs/execution/STATE.md`](execution/STATE.md).

---

> **Retomada atual:** shared e proteção de convite entregues; ajustar contratos e inventário com o prompt do Thyago antes de WP-002. Veja [STATE.md](execution/STATE.md).

## Estratégia de Execução: Zero Retrabalho (Corrigir *Durante* a Migração do Módulo)

Em vez de remendar rotas legadas acopladas (`src/app/api/**/route.ts`) e depois reescrevê-las para extrair casos de uso e repositórios, o plano executa **6 Waves ordenadas por criticidade**, onde:
1. A **Wave 1 (`WP-001`)** cria a fundação `src/shared/` já com `withSerializableTx` (forçando `IsolationLevel.Serializable` por padrão), `agenda-time` (UTC wall-clock) e `extractTenantContext`.
2. As **Waves 2 a 5 (`WP-002` a `WP-005`)** migram os subdomínios na ordem de risco (`financeiro` $\rightarrow$ `agenda` $\rightarrow$ `identidade + catalogo` $\rightarrow$ `clientes`), eliminando os bugs críticos, IDORs e rotas duplicadas **como resultado direto da extração dos `UseCases` e `Prisma*Repositories`**, reduzindo a catraca `npm run test:arch` até zerar todas as 36 rotas legadas.
3. A **Wave 6 (`WP-006`)** inaugura o 6º subdomínio (`src/modules/comunicacao/`), conecta os 4 hooks da agenda/fechamento e finaliza as telas de CRM e Financeiro Dia/Mês.

---

## Checklist Macro das 6 Waves

### Wave 1 (`WP-001`) — Fundação Técnica `src/shared/` & Limpeza Base
- [x] Criar `src/shared/db/client.ts` e `src/shared/serializable-retry/with-serializable-tx.ts` (`IsolationLevel.Serializable` obrigatório + retry `P2034`).
- [x] Criar `src/shared/civil-time/agenda-time.ts` (`getDayBoundsUTC`, `getMonthBoundsUTC`).
- [x] Criar `src/shared/errors/domain-errors.ts`, `src/shared/http/error-mapper.ts`, `src/shared/http/tenant-context.ts` e `src/shared/events/domain-events.ts`.
- [x] Remover rotas órfãs `/api/debug/route.ts` e `/api/route.ts`.
- [ ] Remover `src/lib/calcFatias.ts` e testes legados ao executar WP-002, conforme contrato detalhado.

### Wave 2 (`WP-002`) — Subdomínio `src/modules/financeiro/` (Crítico #1)
- [ ] Extrair `financeiro/domain/` (`ComissionEngine` sobre valor bruto `BR-COM-012`, `GorjetaPolicy` 100% executora `BR-FIN-004`, `CashClosingCalculator`).
- [ ] Extrair `financeiro/application/` (`FecharAtendimentoUseCase`, `PagarSaldoProfissionalUseCase`, `EstornarTransacaoUseCase`, `RegistrarDespesaUseCase`, `RegistrarFechamentoCaixaDiarioUseCase`, `ConsultarResumoFinanceiroUseCase` Dia/Mês em UTC).
- [ ] Extrair `financeiro/infrastructure/PrismaFinanceiroRepository` usando `withSerializableTx` (**zera a allowlist `ARCH-005`** em `/api/atendimentos/fechar` e `/api/saldos/pagar`).
- [ ] Converter as 8 rotas financeiras em Thin Route Handlers e removê-las da allowlist de `ARCH-004`.

### Wave 3 (`WP-003`) — Subdomínio `src/modules/agenda/` (Crítico #2)
- [ ] Extrair `agenda/domain/` (`DisponibilidadeEngine`, `AgendamentoStatusMachine`).
- [ ] Extrair `agenda/application/` unificando rotas duplicadas:
  - `/api/agenda/bloqueio` + `/api/profissional/bloqueio` $\rightarrow$ `BloquearHorarioUseCase` (em `withSerializableTx`).
  - `/api/agenda/reagendar` + `/api/agenda/reagendar-publico` $\rightarrow$ `ReagendarAtendimentoUseCase` (em `withSerializableTx`).
  - `/api/agenda/publica` + `/api/agendar/[slug]` $\rightarrow$ `ConsultarCatalogoPublicoSalaoUseCase` / `CriarAgendamentoPublicoUseCase` (`DEC-022`).
  - `/api/agenda/cancelar` + `/api/agenda/[id]/cancelar` $\rightarrow$ `CancelarAgendamentoUseCase` (`DEC-021`).
- [ ] Corrigir URL do botão "Copiar Meu Link" em `/profissional/page.tsx` para `/[slug]/agendar?profissional=[id]`.
- [ ] Converter as 13 rotas de agenda com DB em Thin Route Handlers e removê-las da allowlist de `ARCH-004`.

### Wave 4 (`WP-004`) — Subdomínios `src/modules/identidade/` & `src/modules/catalogo/` (Crítico #3)
- [ ] Extrair `identidade/` unificando `/api/profissionais/convite` + `/api/profissionais/criar-acesso` (`EmitirConviteProfissionalUseCase` com claim `purpose: 'invite'`), bloqueando `purpose === 'invite'` como sessão no `middleware.ts` (`DEC-023`) e exigindo `profissional.ativo === true` no login.
- [ ] Extrair `catalogo/` (`ReguaComissaoValidator` soma 100%, CRUDs de Serviços/Adicionais/Profissionais e `VincularAdicionalAoServicoUseCase` validando `salonId` e `ativo: true` de ambos os lados — **elimina IDOR em `/api/servicos/[id]/adicionais`**).
- [ ] Converter as 13 rotas de `identidade` e `catalogo` em Thin Route Handlers e removê-las da allowlist de `ARCH-004`.

### Wave 5 (`WP-005`) — Subdomínio `src/modules/clientes/` & Zeramento da Catraca Legada
- [ ] Adicionar `optOutComunicacao` em `Cliente` e parâmetros de CRM em `Salon` no `prisma/schema.prisma`.
- [ ] Implementar `RetentionPolicy` em `clientes/domain/` (média histórica $\ge 2$ visitas `'finalizado'` ou fallback 60 dias / 2 meses + travas anti-spam `BR-CRM-004`).
- [ ] Migrar `/api/clientes` e `/api/clientes/[id]/historico` (UTC wall-clock) e criar `GET /api/clientes/reativacao`.
- [ ] **Zerar `LEGACY_ROUTES_PENDING_MIGRATION` em `dec-024-architecture.test.ts` (`0` rotas legadas restantes).**

### Wave 6 (`WP-006`) — Subdomínio `src/modules/comunicacao/`, 4 Hooks e UI Final
- [ ] Adicionar modelos `MensagemDisparo` (Outbox) e `CampanhaComunicacao` ao `prisma/schema.prisma`.
- [ ] Implementar `src/modules/comunicacao/` (`MessageEligibilityPolicy`, `MessageTemplateRenderer`, `WhatsAppLinkBuilder`, `HttpWebhookMessagingGateway` resiliente `RNF-REL-001`).
- [ ] Plugar os 4 hooks (`agendamento.criado`, `agendamento.lembrete`, `agendamento.alterado`, `atendimento.concluido`) e criar as 4 rotas `/api/crm/*`.
- [ ] Atualizar `/clientes/page.tsx` (abas de Reativação 2 meses/ciclo médio e Campanhas) e `/financeiro/page.tsx` + `/dashboard/page.tsx` (Visão Dia e Mês).
