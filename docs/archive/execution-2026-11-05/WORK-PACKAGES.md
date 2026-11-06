---
tags: [fechou, execution, work-packages, waves, autonomous-loop, acceptance-criteria, edge-cases, dec-024, dec-025]
created: 2026-10-19
updated: 2026-10-20
status: vigente
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# WORK-PACKAGES.md — Contrato de Loop Autônomo, Critérios de Aceite (`AC-*`) e Casos de Borda (`EC-*`) por Wave

> **Objetivo deste documento:** Servir como o **Contrato Executável de Loop Autônomo** para migrar 100% do **Fechou** para o **Monolito Modular com Clean/Hexagonal por Subdomínio (`DEC-024` / `DEC-025`)** em **6 Waves (`WP-001` a `WP-006`)**. Cada Wave possui Critérios de Aceite determinísticos (`AC-WPX-*`), Casos de Borda obrigatórios em testes (`EC-WPX-*`) e uma meta numérica exata na Catraca Arquitetural (`npm run test:arch`).

> **Execução autorizada (2026-10-20):** O Thyago autorizou REM-001E e WP-002..WP-006 em sequência, mantendo DA-01.A. O trabalho está na branch/worktree exclusiva indicada em [STATE.md](../../execution/STATE.md); REM-001D, Supabase remoto, deploy, mensagens reais, merge e push seguem fora da autorização. A reconciliação do inventário, rotas existentes, allowlists, validadores e datas inválidas está registrada na [auditoria](AUDIT-2026-10-19.md) e no [inventário de rotas](ROUTE-INVENTORY.md). Não use os números antigos como metas.


> **Registro da revisão documental REM-001E (2026-10-19; autorização posterior substitui a suspensão):** JSON monetário em centavos BRL sem conversão acidental (E-13), preservando colunas existentes; recibo obrigatório em todo sucesso, inclusive sem mudança (E-14). E-08F conclui a parcela multi-tenant da fundação; E-08P/E-09 e testes de rotas reais ficam WP-002/WP-003, incluindo definição de ator e autorização de replay público. O aceite completo da fundação está na seção 4 do contrato. PostgreSQL descartável era preparado em outra conversa; disponibilidade precisava ser validada antes da escrita. Mocks/SKIP não comprovam atomicidade, concorrência ou constraints. DA-01.A preservada; worker/integrações externas permanecem WP-006. A suspensão de implementação desta revisão foi substituída pela autorização subsequente descrita acima.

---

> **Atualização pós-auditoria (2026-10-20):** IMP-01..12 continuam regidos pelo [plano pós-auditoria](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md), sem aceites inferidos dos PASS das waves. IMP-10 e a fatia de autenticação de IMP-11 iniciaram com autorização explícita; estado, evidências e critérios parciais estão no [relatório de execução](IMP-10-11-EXECUCAO-2026-10-20.md). Os aceites integrais AC-10.1..10.4 e AC-11.1..11.4 permanecem pendentes: só quatro testes E2E foram implementados; E2E-02..12, job CI E2E, concorrência/replay PostgreSQL da matriz, inspeção manual completa e teste moderado ainda faltam. D-01..D-04 não foram decididas.

## 1. Algoritmo do Loop Autônomo (Como Executar Todas as Waves de Ponta a Ponta)

```mermaid
flowchart TD
  Start["Início do Loop Autônomo<br/>Ler docs/execution/STATE.md"] --> SelectWP["Selecionar próximo WP-00X<br/>com status NEXT / READY"]
  SelectWP --> ReadCtx["Carregar Read Context do WP-00X<br/>(docs/modules/<modulo>.md)"]
  ReadCtx --> Code["Implementar Camadas do Módulo:<br/>1. domain/ (Puro)<br/>2. application/ (Ports + UseCases)<br/>3. infrastructure/ (Prisma*Repo + Serializable)<br/>4. Thin Route Handlers (src/app/api/**)"]
  Code --> Tests["Escrever/Atualizar Testes Automatizados<br/>cobrindo TODOS os Casos de Borda (EC-WPX-*)"]
  Tests --> Ratchet["Apertar Catraca em dec-024-architecture.test.ts<br/>(Remover rotas migradas da allowlist)"]
  Ratchet --> Gate{"Rodar Gate Triplo:<br/>npm run test:arch &&<br/>npx vitest run &&<br/>npx tsc --noEmit"}
  Gate -- "FALHOU" --> Fix["Auto-Correção no Loop<br/>(Inspecionar erro e corrigir)"]
  Fix --> Gate
  Gate -- "PASSOU 100%" --> UpdateState["Atualizar STATE.md e HANDOFF.md<br/>Marcar WP-00X como DONE"]
  UpdateState --> More{"Ainda há<br/>WP pendente?"}
  More -- "SIM (WP-001..005)" --> SelectWP
  More -- "NÃO (WP-006 DONE)" --> FinalBuild["Rodar npm run build<br/>Entrega Final Concluída"]
```

### Invariantes de Progressão da Catraca (`dec-024-architecture.test.ts`)
A revisão executável substitui os contadores incorretos do plano inicial pelo [inventário real](ROUTE-INVENTORY.md). Base: **36** imports diretos legados e **3** exceções Serializable. A catraca deve remover somente caminhos efetivamente migrados. WP-002 migra as seis rotas financeiras existentes (incluindo `profissional/me`) e cria os três endpoints financeiros previstos; ficam **30** entradas e **1** exceção (`auth/register`). WP-003 remove as entradas reais de agenda; WP-004 remove identidade/catálogo e a exceção restante; WP-005 zera as rotas legadas. Infra `health` permanece autorizada fora da lista. WP-006 mantém as listas vazias.

O quadro anterior (34→26→13→2→0; duas exceções) permanece no histórico Git de `47c13ad`; não constitui meta de remoção artificial. Gates obrigatórios por wave: arquitetura, suíte, TypeScript; provas PostgreSQL para atomicidade/concorrência/tenant; lint e build na entrega final.

---

## 2. Especificação Executável por Wave (Critérios de Aceite `AC-*` & Casos de Borda `EC-*`)

---

### WAVE 1 (`WP-001`) — Fundação Técnica `src/shared/` & Limpeza de Rotas Órfãs

- **Read Context:** [`docs/modules/shared.md`](../../modules/shared.md), [`docs/adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md`](../../adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md).
- **Write Scope:**
  - Criar `src/shared/db/client.ts` (e manter re-export compatível em `src/lib/db.ts`).
  - Criar `src/shared/serializable-retry/with-serializable-tx.ts` (e re-export compatível em `src/lib/prisma-retry.ts`).
  - Criar `src/shared/civil-time/agenda-time.ts` (e re-export compatível em `src/lib/agenda-time.ts`).
  - Criar `src/shared/errors/domain-errors.ts` e `src/shared/http/error-mapper.ts`.
  - Criar `src/shared/http/tenant-context.ts`.
  - Criar `src/shared/events/domain-events.ts`.
  - Remover rotas órfãs `src/app/api/debug/route.ts` e `src/app/api/route.ts` e retirá-las de `LEGACY_ROUTES_PENDING_MIGRATION`.
  - Criar suíte de testes da fundação em `src/shared/__tests__/shared-foundation.test.ts`.

#### Critérios de Aceite (`AC-WP1-*`)
- [x] **`AC-WP1-01` (`withSerializableTx`):** Abre transação Prisma sempre com `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` por padrão, sem exigir que o chamador passe o nível manualmente.
- [x] **`AC-WP1-02` (`agenda-time`):** Expõe `parseCivilDate`, `getDayBoundsUTC(dateStr)` e `getMonthBoundsUTC(year, month)` retornando objetos `Date` em UTC wall-clock (`00:00:00.000Z` ao próximo `00:00:00.000Z`), independente do `TZ` do sistema operacional.
- [x] **`AC-WP1-03` (`domain-errors` + `error-mapper`):** Mapeia deterministicamente `ValidationError` $\rightarrow 400$, `UnauthorizedError` $\rightarrow 401$, `ForbiddenError` $\rightarrow 403$, `NotFoundError` $\rightarrow 404`, `ConflictError` $\rightarrow 409` e erros desconhecidos $\rightarrow 500` sem vazar stack trace.
- [x] **`AC-WP1-04` (`tenant-context`):** `extractTenantContext(req)` extrai `salonId`, `userId`, `role` (`'gestor' | 'profissional'`) e `profissionalId` dos headers do middleware (`DEC-014`).
- [x] **`AC-WP1-05` (Remoção de rotas órfãs):** `src/app/api/debug/route.ts` e `src/app/api/route.ts` não existem mais e as duas rotas órfãs foram removidas; o inventário real foi recalculado (36 rotas e 3 exceções), sem perseguir as metas obsoletas 34/2. Ao concluir WP-002..005, as allowlists estão vazias e `health` permanece infraestrutura autorizada. Evidência: `ROUTE-INVENTORY.md` e teste arquitetural.

#### Casos de Borda Obrigatórios em Teste (`EC-WP1-*` em `src/shared/__tests__/shared-foundation.test.ts`)
1. **`EC-WP1-01` (Conflito de Serialização `P2034` / `40001` Recuperável):** `withSerializableTx` falha nas 2 primeiras tentativas com erro Prisma `code: 'P2034'` e sucede na 3ª tentativa, retornando o resultado sem duplicar efeitos colaterais.
2. **`EC-WP1-02` (Exaustão de Retries `P2034`):** Se todas as `maxRetries` (ex.: 3) falharem com `P2034`, `withSerializableTx` propaga o erro original após exatamente 3 tentativas.
3. **`EC-WP1-03` (Erro de Negócio Não-Transiente dentro da Transação):** Se a callback lançar `ValidationError` ou `ConflictError` (que não é `P2034`), `withSerializableTx` aborta na 1ª tentativa (**sem** fazer retry desnecessário).
4. **`EC-WP1-04` (Virada de Ano e Ano Bissexto em `getMonthBoundsUTC`):**
   - `getMonthBoundsUTC(2026, 12)` retorna `{ start: 2026-12-01T00:00:00.000Z, end: 2027-01-01T00:00:00.000Z }`.
   - `getMonthBoundsUTC(2024, 2)` (bissexto) + `getDayBoundsUTC('2024-02-29')` aceita 29/fev, enquanto `parseCivilDate('2026-02-29')` (não-bissexto) lança `ValidationError`.
5. **`EC-WP1-05` (Headers Ausentes ou Role Inválida em `extractTenantContext` / `requireRole`):**
   - Chamada sem `x-salon-id` ou `x-user-id` lança `UnauthorizedError` (`401`).
   - Sessão com `role: 'profissional'` sem `x-profissional-id` lança `ForbiddenError` (`403`).
   - Sessão `profissional` tentando acessar caso de uso restrito a `['gestor']` lança `ForbiddenError` (`403`).
6. **`EC-WP1-06` (Isolamento de Falha em Listener do `DomainEventBus`):** Se um handler assíncrono não-crítico falhar, o barramento permite capturar/isolar sem corromper o payload emitido.

---

### WAVE 2 (`WP-002`) — Subdomínio `src/modules/financeiro/` (Comissões, Gorjeta 100%, Dia/Mês e Fechamento `Serializable`)

- **Pre-conditions:** `WP-001` `DONE`.
- **Read Context:** [`docs/modules/financeiro.md`](../../modules/financeiro.md), [`docs/adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md`](../../adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md).
- **Write Scope:**
  - Criar `src/modules/financeiro/domain/` (`ComissionEngine`, `GorjetaPolicy`, `CashClosingCalculator`) e manter re-export em `src/domain/comissao/ComissionEngine.ts`.
  - Remover `src/lib/calcFatias.ts`, `tests/calcFatias.test.ts` e `tests/maquininha.test.ts`; atualizar `tests/edge-cases.test.ts` para usar `src/modules/financeiro`.
  - Criar `src/modules/financeiro/application/` (`ports/IFinanceiroRepository.ts` + UseCases: `FecharAtendimentoUseCase`, `PagarSaldoProfissionalUseCase`, `EstornarTransacaoUseCase`, `RegistrarDespesaUseCase`, `RegistrarFechamentoCaixaDiarioUseCase`, `ConsultarResumoFinanceiroUseCase`, `ConsultarHistoricoAtendimentosUseCase`, `ConsultarSaldosUseCase`).
  - Criar `src/modules/financeiro/infrastructure/PrismaFinanceiroRepository.ts` e fachada `src/modules/financeiro/index.ts`.
  - Converter as 8 rotas financeiras (`atendimentos/fechar`, `saldos`, `saldos/pagar`, `transacoes/[id]/estornar`, `financeiro/despesa`, `financeiro/fechamento-caixa`, `resumo`, `historico`) em Thin Handlers.
  - Remover as 8 rotas de `LEGACY_ROUTES_PENDING_MIGRATION` e esvaziar `SERIALIZABLE_OMISSION_ALLOWLIST` (`size === 0`) em `dec-024-architecture.test.ts`.

#### Critérios de Aceite (`AC-WP2-*`)
- [x] **`AC-WP2-01` (Zeramento de `ARCH-005`):** `LEGACY_MISSING_SERIALIZABLE_ALLOWLIST` em `dec-024-architecture.test.ts` tem somente `auth/register` até WP-004; fechamento de atendimento, pagamento de saldo e estorno rodam via `withSerializableTx`.
- [x] **`AC-WP2-02` (Comissão sobre Valor Bruto `BR-COM-012`):** `src/lib/calcFatias.ts` foi removido; `ComissionEngine` calcula fatias A/B/C sobre o valor bruto de cada item.
- [x] **`AC-WP2-03` (Gorjeta 100% da Executora `BR-FIN-004`):** No fechamento com `valorGorjeta > 0`, 100% do `valorGorjeta` incrementa `SaldoProfissional.saldoAPagar` da profissional executora principal, sem rateio com salão, parceira de insumo ou assistente.
- [x] **`AC-WP2-04` (Visão Financeira do Dia e do Mês `BR-FIN-009`):** `ConsultarResumoFinanceiroUseCase`, `RegistrarFechamentoCaixaDiarioUseCase` e `ConsultarHistoricoAtendimentosUseCase` usam `getDayBoundsUTC` e `getMonthBoundsUTC` (`src/shared/civil-time`).
- [x] **`AC-WP2-05` (Catraca `ARCH-004`):** As seis rotas existentes financeiras e três rotas previstas não importam `db` diretamente; `LEGACY_ROUTES_PENDING_MIGRATION` cai de `36` para `30`.

#### Casos de Borda Obrigatórios em Teste (`EC-WP2-*` em `src/modules/financeiro/__tests__/`)
1. **`EC-WP2-01` (Duplo Clique / Fechamento Concorrente do Mesmo Atendimento):** Duas chamadas simultâneas a `FecharAtendimentoUseCase` para o mesmo `agendamentoId`: apenas a 1ª persiste pagamento/comissões/saldo; a 2ª lê `status === 'finalizado'` dentro da transação `Serializable` e falha com `400`/`409` sem duplicar comissão nem saldo.
2. **`EC-WP2-02` (Gorjeta + Parceria de Insumo + Taxa de Assistente):** Serviço de R$ 200,00 (Régua 30% A / 20% B parceira / 50% C executora, assistente R$ 15,00) + Gorjeta de R$ 30,00:
   - Salão recebe R$ 60,00 (30% de 200);
   - Parceira recebe R$ 40,00 (20% de 200);
   - Executora recebe R$ 85,00 de comissão ($100 - 15$) **+ R$ 30,00 de gorjeta integral** = **R$ 115,00** creditados em `SaldoProfissional.saldoAPagar`.
3. **`EC-WP2-03` (Profissional Tentando Fechar Comanda de Outra Profissional — `DEC-021`):** Quando `ctx.role === 'profissional'` e `agendamento.profissionalId !== ctx.profissionalId`, lança `ForbiddenError` (`403`) antes de qualquer escrita.
4. **`EC-WP2-04` (Profissional Sublocada com `geraFinanceiro: false` vs `true`):**
   - Se `geraFinanceiro === false`: marca atendimento como `'finalizado'` sem gerar retenção indevida do salão.
   - Se `geraFinanceiro === true`: atribui 100% do valor aplicável à profissional sublocada (`BR-COM-006`).
5. **`EC-WP2-05` (Pagamento de Saldo Concorrente / Valor Maior que `saldoAPagar`):** Duas requisições concorrentes tentando sacar R$ 100,00 de um `saldoAPagar` de R$ 100,00: a 1ª zera o saldo (`saldoAPagar = 0`) e grava `Ledger(tipo='saida')`; a 2ª é bloqueada com `ValidationError` (`Saldo insuficiente`), nunca deixando `saldoAPagar < 0`.
6. **`EC-WP2-06` (Duplo Estorno da Mesma Transação):** Tentar estornar um registro do `Ledger` que já possui estorno vinculado (`estornoDeId`) ou que já é um estorno deve ser rejeitado com `400`/`409` sem abater o saldo profissional duas vezes.
7. **`EC-WP2-07` (Fechamento às 23:30 UTC vs Resumo Diário/Mensal):** Atendimento fechado em `2026-10-31T23:30:00.000Z` contabiliza no caixa do dia `2026-10-31` e no mês `10/2026` (sem vazar para `01/11` por offset de fuso local `-03:00`).

---


> Aceite factual WP-002: provas e limites em STATE.md e tests/integration/financial.test.ts. Metas antigas de oito remoções/zero exceções são substituídas pelo inventário reconciliado; não implicam remover auth/register antecipadamente.

### WAVE 3 (`WP-003`) — Subdomínio `src/modules/agenda/` (Disponibilidade, Reserva, Reagendamento `Serializable`, Deduplicação e Link Pessoal)

- **Pre-conditions:** `WP-001` e `WP-002` `DONE`.
- **Read Context:** [`docs/modules/agenda.md`](../../modules/agenda.md), [`docs/adr/DEC-021-Autonomia-Portal-Profissional.md`](../../adr/DEC-021-Autonomia-Portal-Profissional.md), [`docs/adr/DEC-022-Agendamento-Publico-Link-Master-Pessoal.md`](../../adr/DEC-022-Agendamento-Publico-Link-Master-Pessoal.md).
- **Write Scope:**
  - Criar `src/modules/agenda/domain/` (`DisponibilidadeEngine`, `AgendamentoStatusMachine`) e manter re-export em `src/domain/agenda/calcDisponibilidade.ts` e `src/lib/agendamento-status.ts`.
  - Criar `src/modules/agenda/application/` (`ports/IAgendaRepository.ts` + UseCases de listagem, disponibilidade, catálogo público, reserva interna/pública, reagendamento interno/público, bloqueio/desbloqueio, cancelamento, status e upsell).
  - Criar `src/modules/agenda/infrastructure/PrismaAgendaRepository.ts` e `src/modules/agenda/index.ts`.
  - Corrigir o botão "Copiar Meu Link" em `src/app/profissional/page.tsx` para `/${salonSlug}/agendar?profissional=${profissionalId}` (`DEC-022`).
  - Converter as 14 rotas de agenda (13 que importavam `db` + `disponibilidade`) em Thin Handlers e remover as 13 rotas de `LEGACY_ROUTES_PENDING_MIGRATION` (`30` → `17`, inventário reconciliado).

#### Critérios de Aceite (`AC-WP3-*`)
- [x] **`AC-WP3-01` (Unificação de Rotas Duplicadas):**
  - `/api/agenda/bloqueio` e `/api/profissional/bloqueio` delegam para o mesmo `BloquearHorarioUseCase` / `RemoverBloqueioUseCase`.
  - `/api/agenda/reagendar` e `/api/agenda/reagendar-publico` delegam para o mesmo `ReagendarAtendimentoUseCase`.
  - `/api/agenda/publica` e `/api/agendar/[slug]` delegam para os mesmos UseCases públicos de `agenda`.
  - `/api/agenda/cancelar` e `/api/agenda/[id]/cancelar` delegam para o mesmo `CancelarAgendamentoUseCase`.
- [x] **`AC-WP3-02` (Reagendamento e Bloqueio em `Serializable`):** Tanto o reagendamento quanto a criação de bloqueio de agenda executam verificação de colisão + escrita dentro de `withSerializableTx`.
- [x] **`AC-WP3-03` (Link Pessoal da Profissional `DEC-022`):** `src/app/profissional/page.tsx` copia a URL `/${salonSlug}/agendar?profissional=${profissionalId}`.
- [x] **`AC-WP3-04` (Catraca `ARCH-004`):** As 13 rotas de agenda com DB saem de `LEGACY_ROUTES_PENDING_MIGRATION` (`30` → `17`, inventário reconciliado).

#### Casos de Borda Obrigatórios em Teste (`EC-WP3-*` em `src/modules/agenda/__tests__/`)
1. **`EC-WP3-01` (Reagendamento Concorrente para o Mesmo Horário):** Dois clientes tentam reagendar para o último slot livre (`14:00`) da mesma profissional simultaneamente: `withSerializableTx` garante que o 1º sucede e o 2º recebe `ConflictError` (`409 Horário indisponível`).
2. **`EC-WP3-02` (Reagendamento para o Próprio Horário / Overlap Consigo Mesmo):** Reagendar um atendimento de `10:00–11:00` para `10:30–11:30` da mesma profissional deve **ignorar o próprio `agendamento.id`** na busca de conflitos (não colidindo consigo mesmo).
3. **`EC-WP3-03` (Bloqueio de Horário Sobrepondo Agendamento Ativo):** Tentar criar um bloqueio (`status: 'bloqueado'`) das `13:00` às `15:00` quando já existe um cliente `'agendado'` às `14:00` para aquela profissional deve ser rejeitado com `ConflictError` (`409`).
4. **`EC-WP3-04` (Autonomia Escopada no Portal Profissional — `DEC-021`):**
   - Se `ctx.role === 'profissional'`, `BloquearHorarioUseCase` força `profissionalId = ctx.profissionalId` (ignorando tentativa de bloquear colega).
   - Se `ctx.role === 'profissional'` tentar cancelar agendamento de outra profissional, `CancelarAgendamentoUseCase` lança `ForbiddenError` (`403`).
   - Se `ctx.role === 'profissional'` tentar marcar `status: 'nao_compareceu'` (exclusivo da gestora), lança `ForbiddenError` (`403`).
5. **`EC-WP3-05` (Imutabilidade de Atendimento `'finalizado'`):** Tentar cancelar, reagendar ou alterar adicionais (upsell) de um agendamento cujo `status === 'finalizado'` lança `ValidationError`/`ConflictError` (`400`/`409`).
6. **`EC-WP3-06` (Adicional Adicionado Aumenta Duração e Colide com Próximo Agendamento):** Adicionar um adicional de `+30min` a um atendimento das `10:00–11:00` quando a profissional já tem outro cliente às `11:00` deve validar conflito ou atualizar `duracaoTotalMinutos` consistentemente com `salonId` validado (`BR-TEN-002`).

---

### WAVE 4 (`WP-004`) — Subdomínios `src/modules/identidade/` & `src/modules/catalogo/` (JWT Invite, Login Ativo, Fix IDOR e Validador de Régua)

- **Pre-conditions:** `WP-001` `DONE`.
- **Read Context:** [`docs/modules/identidade.md`](../../modules/identidade.md), [`docs/modules/catalogo.md`](../../modules/catalogo.md), [`docs/adr/DEC-023-Onboarding-Convite-Profissional.md`](../../adr/DEC-023-Onboarding-Convite-Profissional.md).
- **Write Scope:**
  - Criar `src/modules/identidade/{domain,application,infrastructure,index.ts}`.
  - Atualizar `src/lib/auth.ts` e `src/middleware.ts` para diferenciar tokens `purpose: 'session'` vs `purpose: 'invite'` (`DEC-023`).
  - Criar `src/modules/catalogo/{domain,application,infrastructure,index.ts}`.
  - Converter as 7 rotas de `identidade` e as 7 rotas de `catalogo` em Thin Handlers e remover as 11 rotas que estavam na allowlist de `LEGACY_ROUTES_PENDING_MIGRATION` (`17` → `2`).

#### Critérios de Aceite (`AC-WP4-*`)
- [x] **`AC-WP4-01` (Isolamento do Token de Convite `DEC-023`):** Tokens gerados por `EmitirConviteProfissionalUseCase` (`/api/profissionais/convite` e `/api/profissionais/criar-acesso`) carregam `purpose: 'invite'`. O `middleware.ts` rejeita (`401`) qualquer cookie `fechou-session` cujo payload tenha `purpose === 'invite'`.
- [x] **`AC-WP4-02` (Bloqueio de Profissional Inativa no Login e Convite):** `AutenticarUsuarioUseCase` (`/api/auth/login`) e `AceitarConviteProfissionalUseCase` (`/api/auth/aceitar-convite`) rejeitam (`403`) se `profissional.ativo === false`.
- [x] **`AC-WP4-03` (Correção de IDOR Cross-Tenant em `/api/servicos/[id]/adicionais`):** `PrismaCatalogoRepository.vincularAdicional(salonId, servicoId, adicionalId)` verifica que **ambos** (`Servico` e `Adicional`) pertencem ao `salonId` e possuem `ativo: true` antes de criar o vínculo (`BR-TEN-002`).
- [x] **`AC-WP4-04` (Catraca `ARCH-004`):** As 15 rotas existentes pendentes de `identidade` e `catalogo` saem de `LEGACY_ROUTES_PENDING_MIGRATION` (`17` → `2`).

#### Casos de Borda Obrigatórios em Teste (`EC-WP4-*` em `src/modules/identidade/__tests__/` e `src/modules/catalogo/__tests__/`)
1. **`EC-WP4-01` (Ataque de Replay de Token de Convite como Cookie `fechou-session`):** Enviar um JWT de convite (`purpose: 'invite'`) no cookie `fechou-session` para acessar `/api/profissional/me` deve retornar `401 Unauthorized` no `middleware.ts`.
2. **`EC-WP4-02` (Ataque de Aceite de Convite Usando Token de Sessão Normal):** Enviar um JWT de sessão (`purpose: 'session'`) para `POST /api/auth/aceitar-convite` deve ser rejeitado com `400`/`401` (`Token de convite inválido`).
3. **`EC-WP4-03` (Profissional Inativada Após Emissão do Convite ou Antes do Login):** Se a gestora inativar a profissional (`ativo: false`), tanto `POST /api/auth/aceitar-convite` quanto `POST /api/auth/login` devem negar acesso (`403`).
4. **`EC-WP4-04` (Tentativa de IDOR Cross-Tenant no Vínculo Serviço $\leftrightarrow$ Adicional):** Gestora do `Salão A` envia `POST /api/servicos/[servicoSalaoA]/adicionais` com `adicionalId` pertencente ao `Salão B`: o caso de uso retorna `NotFoundError` (`404`) sem criar registro em `ServicoAdicional`.
5. **`EC-WP4-05` (Soma de Régua de Comissão Inválida vs Arredondamento Decimal `BR-COM-010`):**
   - `salaoPct: 30, produtoPct: 20, execucaoPct: 40` (soma `90%`) $\rightarrow$ rejeitado com `ValidationError` (`400`).
   - `salaoPct: 33.33, produtoPct: 33.33, execucaoPct: 33.34` (soma `100.00%` dentro da tolerância `0.01`) $\rightarrow$ aceito com sucesso.

---

### WAVE 5 (`WP-005`) — Subdomínio `src/modules/clientes/` + Motor de Retenção Inteligente e Zeramento da Catraca `ARCH-004`

- **Pre-conditions:** `WP-001` a `WP-004` `DONE`.
- **Read Context:** [`docs/modules/clientes.md`](../../modules/clientes.md), [`docs/adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md`](../../adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md).
- **Write Scope:**
  - Atualizar `prisma/schema.prisma` adicionando `optOutComunicacao Boolean @default(false)` em `Cliente` e parâmetros de retenção/webhook em `Salon` (`cicloRetornoPadraoDias Int @default(60)`, `cooldownPromoDias Int @default(15)`, `reativacaoAuto Boolean @default(false)`, `webhookUrl String?`, `webhookSecret String?`) + rodar `npx prisma generate`.
  - Criar `src/modules/clientes/{domain,application,infrastructure,index.ts}` (`RetentionPolicy`, `GerenciarClientesUseCase`, `ObterFicha360ClienteUseCase`, `ListarFilaReativacaoUseCase`, `PrismaClientesRepository`).
  - Migrar `/api/clientes/route.ts` e `/api/clientes/[id]/historico/route.ts` como Thin Handlers.
  - Criar `src/app/api/clientes/reativacao/route.ts` e autorizá-la para `gestor` (`G`) em `src/lib/authz.ts`.
  - **Esvaziar completamente (`size === 0`) `LEGACY_ROUTES_PENDING_MIGRATION` em `dec-024-architecture.test.ts`!**

#### Critérios de Aceite (`AC-WP5-*`)
- [x] **`AC-WP5-01` (Zeramento Total de `ARCH-004`):** `LEGACY_ROUTES_PENDING_MIGRATION` em `dec-024-architecture.test.ts` tem `size === 0` (nenhuma rota em `src/app/api/**` importa `db`).
- [x] **`AC-WP5-02` (`RetentionPolicy` — Ciclo Inteligente `BR-CRM-001`):** Calcula média aritmética em dias dos intervalos entre visitas `'finalizado'` quando $\ge 2$ visitas (clamped entre `7` e `180` dias) ou usa fallback `cicloRetornoPadraoDias` (`60` dias / 2 meses) quando $< 2$ visitas.
- [x] **`AC-WP5-03` (Travas Anti-Spam `BR-CRM-004`):** `RetentionPolicy.avaliarElegibilidadeReativacao` bloqueia clientes com agendamento futuro ativo (`'agendado' | 'em_atendimento'`), dentro do cooldown promocional de `15 dias`, com `optOutComunicacao = true` ou `ativo = false`.
- [x] **`AC-WP5-04` (Rota `GET /api/clientes/reativacao`):** Autorizada apenas para `gestor` em `src/lib/authz.ts` e retorna a fila ordenada por maior atraso relativo.

#### Casos de Borda Obrigatórios em Teste (`EC-WP5-*` em `src/modules/clientes/__tests__/`)
1. **`EC-WP5-01` (Cliente com $\ge 2$ Visitas `'finalizado'` — Ciclo Personalizado):** Cliente veio nos dias `01/06`, `01/07` (`30d`) e `31/07` (`30d`): ciclo médio calculado = `30 dias`. Com `35 dias` desde a última visita, ela **já entra** na fila de reativação (mesmo antes dos 60 dias padrão do salão).
2. **`EC-WP5-02` (Cliente com Apenas 1 Visita `'finalizado'` + 3 Canceladas — Fallback de 60 Dias):** Atendimentos `'cancelado'` ou `'nao_compareceu'` **não** entram no cálculo do ciclo; como há apenas 1 visita `'finalizado'`, aplica-se o fallback do salão (`60 dias`). Com `45 dias` ela ainda não entra; com `60 dias` ela entra na fila.
3. **`EC-WP5-03` (Clamping de Outliers `7..180` Dias):**
   - Cliente que veio 2 vezes no mesmo dia ou com intervalo de 2 dias $\rightarrow$ ciclo esperado é limitado ao mínimo de **`7 dias`**.
   - Cliente que ficou 1 ano (`365 dias`) entre duas visitas $\rightarrow$ ciclo esperado é limitado ao máximo de **`180 dias`**.
4. **`EC-WP5-04` (Cliente Sumida Há 2 Meses Mas Com Agendamento Futuro — `EC-CRM-01`):** Última visita `'finalizado'` há `70 dias` (acima do ciclo de `60d`), porém possui agendamento `'agendado'` para amanhã $\rightarrow$ **bloqueada** (`elegivel: false, motivoBloqueio: 'AGENDAMENTO_FUTURO_ATIVO'`).
5. **`EC-WP5-05` (Cliente em Cooldown de 15 Dias ou Opt-Out — `EC-CRM-02`):**
   - Recebeu mensagem de reativação/promoção há `10 dias` (`< 15d`) $\rightarrow$ **bloqueada** (`COOLDOWN_RECENTE`).
   - Marcada com `optOutComunicacao = true` $\rightarrow$ **bloqueada** (`OPT_OUT`).

---

### WAVE 6 (`WP-006`) — Subdomínio `src/modules/comunicacao/` (Outbox, 4 Hooks da Agenda, Campanhas, Webhook + `wa.me` e UI Final)

- **Pre-conditions:** `WP-001` a `WP-005` `DONE`.
- **Read Context:** [`docs/modules/comunicacao.md`](../../modules/comunicacao.md), [`docs/product/PRD.md`](../../product/PRD.md).
- **Write Scope:**
  - Adicionar `MensagemDisparo` e `CampanhaComunicacao` em `prisma/schema.prisma` + rodar `npx prisma generate`.
  - Criar `src/modules/comunicacao/{domain,application,infrastructure,index.ts}` (`MessageEligibilityPolicy`, `MessageTemplateRenderer`, `WhatsAppLinkBuilder`, `HttpWebhookMessagingGateway`, `PrismaComunicacaoRepository` e UseCases de Hooks, Reativação, Campanhas, Mensagem Direta e Lembretes).
  - Conectar os 4 hooks (`agendamento.criado`, `agendamento.lembrete`, `agendamento.alterado`, `atendimento.concluido`) nos fluxos de `agenda` e `financeiro`.
  - Criar as 4 rotas finas (`/api/crm/mensagens`, `/api/crm/reativacao/disparar`, `/api/crm/campanhas`, `/api/crm/lembretes/processar`) e autorizá-las para `gestor` (`G`) em `src/lib/authz.ts`.
  - Atualizar `/clientes/page.tsx` (abas de **Fila de Reativação**, **Campanhas de Promoção** e **Disparo 1-Clique / Webhook**) e `/financeiro/page.tsx` + `/dashboard/page.tsx` (Visão Financeira do Dia e do Mês).

#### Critérios de Aceite (`AC-WP6-*`)
- [x] **`AC-WP6-01` (Produtores e 4 hooks `BR-MSG-001`):** Os produtores persistem eventos genéricos `DomainEventOutbox` junto ao negócio; após commit, o consumidor cria `MensagemDisparo` com `waMeUrl`. Criação, alteração/cancelamento, lembrete e conclusão são cobertos em `tests/integration/comunicacao.test.ts`; worker e gateway nunca rodam dentro da transação de negócio.
- [x] **`AC-WP6-02` (Resiliência Não-Bloqueante `RNF-REL-001`):** HTTP 500 e timeout deixam a mutação de negócio confirmada, registram `FALHOU` e preservam `waMeUrl`; resultado incerto não é repetido automaticamente. Falha conhecida pode ser repetida com backoff e a mesma chave idempotente.
- [x] **`AC-WP6-03` (Campanhas e reativação `BR-CRM-004`):** Rotas CRM exigem `gestor`, não importam `db`, revalidam estado/telefone/opt-out/agendamento futuro/cooldown sob transação e serializam campanhas concorrentes por cliente. Evidência PostgreSQL em `tests/integration/comunicacao.test.ts` e `test:arch`.
- [x] **`AC-WP6-04` (Worker durável):** Claims com `SKIP LOCKED`, lease e fencing recuperam quedas sem apagar eventos; consumo idempotente evita duplicação de mensagens. `scripts/communication-worker.ts` varre todos os salões em batches limitados, isola falhas por tenant, repete o ciclo com intervalo configurável e encerra por sinal. Timeout DNS/rede possui limite, destinos privados são bloqueados, redirects não são seguidos e entrega externa permanece desligada por padrão. Provas PostgreSQL/provedor local em `tests/integration/comunicacao.test.ts`, worker em `ComunicacaoWorker.test.ts` e inicialização segura em `worker-check`.
- [x] **`AC-WP6-05` (Interfaces):** `/clientes` expõe retenção, campanhas, mensagens/links e processamento manual; `/financeiro` e `/dashboard` mostram resumo diário/mensal. Smoke test em navegador local confirmou abas, formulário e resumo.
- [x] **`AC-WP6-06` (Gates de saída):** `npm run test:arch`, suíte completa sem SKIP, TypeScript, lint e `npm run build` passam. O runner `scripts/local-postgres.mjs` valida o banco descartável antes de todos os comandos que o acessam.

O processo pode ser executado com `npm run worker:communication`; `npm run worker:communication:check` valida inicialização e conexão sem processar mensagens e força entrega desabilitada. Nenhum daemon foi iniciado nem cron/deploy foi configurado neste pedido.


#### Casos de Borda Obrigatórios (`EC-WP6-*`; provas PostgreSQL em `tests/integration/comunicacao.test.ts`, regras puras em `src/modules/comunicacao/domain/MessagePolicy.test.ts`)
1. **`EC-WP6-01` (Cliente em Cooldown Promocional Faz Novo Agendamento — `EC-MSG-01`):** Cliente recebeu promoção há `3 dias` (está em cooldown de 15d) e agenda um corte hoje: o hook transacional `agendamento.criado` **DEVE ser enviado normalmente** (cooldown só bloqueia `REATIVACAO` e `PROMOCAO`, nunca hooks operacionais `CONFIRMACAO`, `LEMBRETE`, `ALTERACAO`, `POS_ATENDIMENTO`).
2. **`EC-WP6-02` (Webhook Fora do Ar / Timeout durante Agendamento ou Fechamento — `EC-MSG-02`):** Quando o `HttpWebhookMessagingGateway` retorna erro `500` ou timeout de rede, o agendamento/fechamento retorna `200`/`201` normalmente e a Outbox grava `status: 'FALHOU'` com `waMeUrl` válida (`https://wa.me/55...`) para reenvio manual de 1 clique.
3. **`EC-WP6-03` (Idempotência de Disparo via `chaveIdempotencia`):** Se o mesmo evento (chave baseada no `eventId`, ou lembrete da ocorrência identificada pelo `sourceOccurrenceId`) for processado duas vezes, a Outbox ignora a duplicata sem enviar duas mensagens para o WhatsApp da cliente.
4. **`EC-WP6-04` (Normalização de Telefone Brasileiro no `WhatsAppLinkBuilder`):** Telefone salvo como `"(11) 98888-7777"` ou `"11988887777"` é normalizado para `https://wa.me/5511988887777?text=...` com texto URL-encoded.
