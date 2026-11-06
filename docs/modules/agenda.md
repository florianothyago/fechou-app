---
tags: [fechou, module-spec, agenda, disponibilidade, bloqueios, public-booking, dec-021, dec-022]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/agenda` (Motor de Disponibilidade, Reservas, Bloqueios e Eventos)

> **Objetivo deste documento:** Especificar de forma autocontida o subdomínio **`agenda`** (`RF-AGE-001` a `RF-AGE-007`), cobrindo o `DisponibilidadeEngine`, a máquina de estados de `Agendamento.status` (`'agendado' | 'em_atendimento' | 'finalizado' | 'cancelado' | 'nao_compareceu' | 'bloqueado'`), transações `Serializable`, autonomia do portal profissional (`DEC-021`), agendamento público Master/Pessoal (`DEC-022`) e emissão de eventos para `comunicacao` (`DEC-025`).

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):** `Agendamento`, `AgendamentoAdicional`.
- **Modelos Consultados/Reutilizados via Ports:** `Salon` (`horaAbertura`, `horaFechamento`), `Profissional`, `Servico`, `Adicional`, `Cliente` (busca/criação por telefone no agendamento público — `DEC-009`).
- **Eventos Emitidos para `comunicacao`:** `agendamento.criado`, `agendamento.lembrete`, `agendamento.alterado` (`reagendado` | `cancelado`).
- **Requisitos e Regras Atendidos:** `RF-AGE-001..007`, `BR-AGE-001..007`, `BR-PRO-001..005`, `DEC-005`, `DEC-009`, `DEC-011`, `DEC-016`, `DEC-021`, `DEC-022`, `DEC-025`.

```text
src/modules/agenda/
├── domain/
│   ├── services/DisponibilidadeEngine.ts  # Cálculo puro de slots livres (serviço + adicionais - ocupações)
│   └── entities/AgendamentoStatusMachine.ts # Estados ('agendado', 'finalizado', 'cancelado', 'nao_compareceu', 'bloqueado')
├── application/
│   ├── ports/IAgendaRepository.ts
│   └── use-cases/
│       ├── ConsultarDisponibilidadeUseCase.ts
│       ├── CriarAgendamentoInternoUseCase.ts
│       ├── CriarAgendamentoPublicoUseCase.ts
│       ├── ReagendarAtendimentoUseCase.ts
│       ├── CancelarAgendamentoUseCase.ts
│       ├── MarcarNoShowUseCase.ts
│       └── CriarBloqueioAgendaUseCase.ts
├── infrastructure/
│   └── PrismaAgendaRepository.ts          # Executa criar/reagendar/bloquear dentro de withSerializableTx
└── index.ts
```

---

## 2. Regras Puras de Domínio e Concorrência (`domain/` & `infrastructure/`)

### 2.1. `DisponibilidadeEngine` (`BR-AGE-002`, `BR-AGE-004`, `DEC-022`)
- **Duração Total Composta:** `duracaoTotalMinutos = servico.duracaoMinutos + sum(adicionais.duracaoMinutos)` (ou `agendamento.duracaoMinutos` quando explícito, ex.: bloqueios).
- **Regra de Colisão de Intervalo Semiaberto:** Dois intervalos $[I_1, F_1)$ e $[I_2, F_2)$ colidem se e somente se $I_1 < F_2 \land F_1 > I_2$.
- **Status que Ocupam Horário (`OCCUPIED_APPOINTMENT_STATUSES` em `src/lib/agenda-status.ts`):**
  - `'agendado'`, `'em_atendimento'`, `'finalizado'`, `'bloqueado'`.
  - Agendamentos `'cancelado'` e `'nao_compareceu'` liberam o slot.

### 2.2. Máquina de Estados e Autonomia da Profissional (`DEC-016`, `DEC-021`)
- **Estados de `Agendamento.status`:** `'agendado' | 'em_atendimento' | 'finalizado' | 'cancelado' | 'nao_compareceu' | 'bloqueado'`.
- **Invariante 1:** Um agendamento `'finalizado'` **não pode** ser cancelado, marcado como `'nao_compareceu'` nem reagendado.
- **Invariante 2 (`DEC-021` Ownership):** Quando `actor.role === 'profissional'`:
  - Em `CancelarAgendamentoUseCase` (`PUT /api/agenda/cancelar`): exige `agendamento.profissionalId === actor.profissionalId` (senão retorna `403`).
  - Em `CriarBloqueioAgendaUseCase` (`POST /api/agenda/bloqueio` e `POST /api/profissional/bloqueio`): força `profissionalId = actor.profissionalId`.

### 2.3. Transações `Serializable` Obrigatórias (`RNF-CON-001`, `ARCH-005`)
As 4 operações abaixo **devem** executar leitura de ocupações do dia + verificação de sobreposição + gravação dentro de `withSerializableTx` (`IsolationLevel.Serializable`):
1. `CriarAgendamentoInternoUseCase` (`POST /api/agenda`)
2. `CriarAgendamentoPublicoUseCase` (`POST /api/agendar/[slug]`)
3. `ReagendarAtendimentoUseCase` (`PUT /api/agenda/reagendar`)
4. `CriarBloqueioAgendaUseCase` (`POST /api/agenda/bloqueio` e `POST /api/profissional/bloqueio`)

---

## 3. Contratos HTTP das Rotas do Subdomínio (12 Rotas Físicas)

*Legenda RBAC (`src/lib/authz.ts`): `P` = `public`, `A` = `authenticated` (`gestor` + `profissional`), `G` = `gestor`, `R` = `profissional`.*

| Rota Física (`src/app/api/**`) | Métodos | RBAC | Use Case / Handler | Status Codes |
| :--- | :---: | :---: | :--- | :--- |
| `/api/agenda/disponibilidade` | `GET` | `P` | `ConsultarDisponibilidadeUseCase` (`?slug=&profissionalId=&data=&duracaoServico=`) | `200`, `400`, `404` |
| `/api/agendar/[slug]` | `POST` | `P` | `CriarAgendamentoPublicoUseCase` (`Serializable` + hook `agendamento.criado`) | `201`, `400`, `404`, `409`, `429` |
| `/api/agenda` | `GET`, `POST` | `G` | Lista agendamentos / `CriarAgendamentoInternoUseCase` (`Serializable` + hook `agendamento.criado`) | `200`, `201`, `400`, `404`, `409` |
| `/api/agenda-grid` | `GET` | `G` | Grade operacional do dia por profissional (usando `salon.horaAbertura` e `horaFechamento`) | `200`, `404` |
| `/api/agenda/dia` | `GET` | `G` | Lista agendamentos detalhados do dia (`?data=YYYY-MM-DD`) em UTC wall-clock | `200`, `400` |
| `/api/agenda/mes` | `GET` | `G` | Resumo de ocupação por dia no intervalo `?inicio=YYYY-MM-DD&fim=YYYY-MM-DD` | `200`, `400` |
| `/api/agenda/reagendar` | `PUT` | `G` | `ReagendarAtendimentoUseCase` (`Serializable` + hook `agendamento.alterado`) | `200`, `400`, `404`, `409` |
| `/api/agenda/cancelar` | `PUT` | `A` | `CancelarAgendamentoUseCase` (valida ownership quando `profissional` — `DEC-021` + hook `agendamento.alterado`) | `200`, `400`, `403`, `404` |
| `/api/agenda/no-show` | `PUT` | `G` | `MarcarNoShowUseCase` (`status: 'nao_compareceu'`) | `200`, `400`, `404` |
| `/api/agenda/bloqueio` | `POST` | `A` | `CriarBloqueioAgendaUseCase` (`Serializable`, `status: 'bloqueado'`) | `201`, `400`, `404`, `409` |
| `/api/profissional/bloqueio` | `POST` | `R` | Delega para `CriarBloqueioAgendaUseCase` com `profissionalId` da sessão | `201`, `400`, `404`, `409` |
| `/api/profissional/agenda` | `GET` | `R` | Agenda individual da profissional logada (`?data=` ou `?inicio=&fim=` até 366 dias) | `200`, `400`, `403`, `404` |

---

## 4. Matriz de Testes Obrigatórios do Módulo

1. **`DisponibilidadeEngine.test.ts` (`domain`):** Slots de 30min com serviço + adicionais, bloqueios (`status: 'bloqueado'`) e expediente do salão.
2. **`ReagendarAtendimentoUseCase.test.ts` e `CriarBloqueioAgendaUseCase.test.ts` (`application`):**
   - Garante que conflito de horário lança `SlotConflictError` (`409`) dentro de transação `Serializable`.
   - Garante que falha no hook de mensagem (`comunicacao`) **não** desfaz o agendamento (`RNF-REL-001`).
3. **`CancelarAgendamentoOwnership.test.ts` (`application`):**
   - Profissional A tentando cancelar agendamento da Profissional B recebe `ForbiddenTenantError` (`403`).


## Implementação WP-003 / DA-01.A

Eventos agora são persistidos na transação do negócio, consumidos só após commit. Agenda pública usa cookie assinado public-actor para criação e autorização booking-access para gestão, escopada por ator/salão/reserva e validada contra publicActorId. Não são sessões de usuário e não aceitam operationId como credencial. O replay revalida autorização, inclusive recibos de criação; invalidar publicActorId revoga gestão e recuperação. Provas reais: `tests/integration/agenda.test.ts`.

Na WP-006, o consumidor `comunicacao` aplica validade e elegibilidade sobre o estado atual e mantém eventos históricos na Outbox. O teste de comunicação comprova os hooks e a falha do gateway sem reverter mutações de agenda.

## Acabamento arquitetural — 2026-10-26

As oito consultas de leitura passaram para application/queries e usam IAgendaReadRepository; PrismaAgendaReadRepository concentra as consultas SQL/Prisma. A fachada mantém os contratos HTTP por adaptação. Comandos e resultados têm tipos explícitos; recibos são decodificados inclusive no replay. Evidências e limites em [relatório](../archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md).

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../specs/mvp-v3/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-AGE-007` (troca de profissional), `BR-AGE-010..017`, `RF-AGE-008..011`, eventos ao vivo (`DEC-030`).

### Schema proposto
- `Agendamento`: `chegadaEm?` (`BR-AGE-015`; status segue `agendado` até iniciar), `iniciadoEm?`, `origem` (link_master, link_pessoal, profissional, balcao, robo), `criadoPorUsuarioId?`, `noShowMarcadoPor?`, `noShowDesfeitoEm?`, `motivoCancelamento?`.
- `ListaEspera`: `salonId`, `clienteId`, `profissionalId?`, `servicoId`, `data`, `periodo` (qualquer, manha, tarde), `posicao`, `avisadaEm?`, `expiraEm?`, `status` (aguardando, avisada, garantiu, expirou, saiu) (`BR-AGE-016`).

### Casos de uso novos
`CriarAgendamentoPelaProfissionalUseCase` (própria agenda, `Serializable`), `MarcarNaoCompareceuUseCase` ampliado para profissional (própria, não fechada) e `DesfazerNaoCompareceuUseCase` (gestora), `RegistrarChegadaUseCase`, `IniciarAtendimentoUseCase`, `ReagendarAtendimentoUseCase` com troca de profissional (habilitação via `catalogo`), `OfertarHorariosAoCancelarQuery` (até 3, `BR-AGE-017`), `CancelarPeloLinkUseCase` (limite 24 h), `EntrarListaEsperaUseCase`, `ProcessarVagaListaEsperaUseCase` (aviso + prazo 30 min, reage a `agendamento.alterado`), `ProximoHorarioLivreQuery` (vitrine e calendário), `OcupacaoSemanaQuery`.
- Todas as datas pelo fuso do salão (`BR-AGE-013`); janela e antecedência do link (`BR-AGE-011/014`) validadas no servidor.

### Eventos novos
`atendimento.chegada`, `atendimento.iniciado`, `lista-espera.vaga`, `agendamento.nao-compareceu`.

### Testes obrigatórios
Profissional na agenda de outra `403`; conflito `409` em `Serializable`; cancelamento pelo link < 24 h recusado; reserva < 2 h recusada; fora da janela recusada; troca para profissional não habilitada recusada; lista de espera: ordem e expiração.
