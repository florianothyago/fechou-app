---
tags: [fechou, execution, state, operational-state, handoff, dec-024, dec-025]
created: 2026-10-19
updated: 2026-10-19
status: vigente
---

# STATE.md — Estado Operacional Vivo da Migração Arquitetural (`DEC-024` & `DEC-025`)

> **Instrução para Qualquer Agente / Modelo (Claude, Gemini, GPT/Codex):**
> 1. **Leia este arquivo primeiro** ao iniciar qualquer sessão.
> 2. **Rode `npm run test:arch`** para validar que o estado descrito aqui corresponde exatamente à árvore de código.
> 3. **Atualize este arquivo** ao concluir um pacote de trabalho (`WP-XXX`) ou ao reduzir a lista `LEGACY_ROUTES_PENDING_MIGRATION` em [`src/__tests__/architecture/dec-024-architecture.test.ts`](../../src/__tests__/architecture/dec-024-architecture.test.ts).

---

## 1. Cursor Atual de Execução

| Chave | Valor Atual |
| :--- | :--- |
| **Última Atualização** | `2026-10-19` |
| **Estratégia Aprovada** | **Migração Modular com Correção Estrutural Integrada (6 Waves, Zero Retrabalho)** — Criar `src/shared/` na Wave 1 e resolver os erros críticos (concorrência `Serializable`, gorjeta 100%, IDOR, tokens de convite, rotas duplicadas) **diretamente ao extrair os UseCases e Repositórios de cada módulo** nas Waves 2 a 6. |
| **Fase Concluída** | Arquitetura (`DEC-024`), Visão de Produto 3 Pilares (`DEC-025`), Specs dos 6 Módulos, Testes de Arquitetura (`npm run test:arch` 6/6 PASS), Contrato de Loop Autônomo (`WORK-PACKAGES.md`) e **Wave 1 (`WP-001` — Fundação `src/shared/` + 12 testes `EC-WP1-01..06` + remoção de rotas órfãs)** |
| **Wave / Pacote Ativo (Próximo)** | **`Wave 2 (WP-002)`** — Migração e Blindagem do Subdomínio `src/modules/financeiro/` (Comissões sobre valor bruto, Gorjeta 100% executora, Fechamento e Repasse `Serializable`, Visão Dia e Mês em UTC e remoção de `calcFatias.ts`) |
| **Pacote em Andamento (`IN_PROGRESS`)** | *Pronto para iniciar `Wave 2 (WP-002)`* |
| **Status de `npm run test:arch` & `vitest`** | `PASS` (`37` suítes / `346` testes passando, incluindo `6/6` Fitness Functions e `12/12` testes de `src/shared/`) |
| **Rotas Legadas na Catraca (`ARCH-004`)** | `36` rotas legadas com DB na allowlist (`debug` e `/api/route.ts` órfãs já removidas) |
| **Omissões `Serializable` na Catraca (`ARCH-005`)** | `2` rotas na allowlist (`atendimentos/fechar` e `saldos/pagar` — serão zeradas na **Wave 2 (`WP-002`)** ao migrar `src/modules/financeiro/`) |

---

## 2. Progresso das 6 Waves e dos 6 Subdomínios (`src/modules/*`)

| Wave / Pacote | Escopo Principal | `domain/` | `application/` | `infrastructure/` | Rotas Finas | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Wave 1 (`WP-001`)** | **Fundação `src/shared/`** (`db`, `withSerializableTx`, `agenda-time`, `AppError`, `tenant-context`, `domain-events`) + remoção de rotas órfãs + `EC-WP1-01..06` | N/A | N/A | `DONE` (`src/shared/`) | `2/2` órfãs removidas | **`DONE`** |
| **Wave 2 (`WP-002`)** | **Módulo `financeiro`** (Comissões sobre valor bruto, Gorjeta 100% executora, Fechamento e Repasse `Serializable`, Estorno, Caixa do Dia e DRE do Mês em UTC) | `PARCIAL` (`src/domain/comissao`) | `PENDENTE` | `PENDENTE` | `0/8` migradas | **`NEXT`** |
| **Wave 3 (`WP-003`)** | **Módulo `agenda`** (`DisponibilidadeEngine`, `AgendamentoStatusMachine`, deduplicação de Bloqueio e Catálogo Público, Reagendamento e Bloqueio `Serializable`, fix Link Pessoal UI) | `PARCIAL` (`src/domain/agenda`) | `PENDENTE` | `PENDENTE` | `1/14` finas | `PLANNED` |
| **Wave 4 (`WP-004`)** | **Módulos `identidade` & `catalogo`** (JWT `purpose: 'invite'`, deduplicação de convite, check `profissional.ativo`, fix IDOR em `/api/servicos/[id]/adicionais`, validador de régua 100%) | `PENDENTE` | `PENDENTE` | `PENDENTE` | `1/15` finas | `PLANNED` |
| **Wave 5 (`WP-005`)** | **Módulo `clientes`** (`RetentionPolicy`: ciclo médio $\ge 2$ visitas `'finalizado'` ou fallback 60d + travas anti-spam `BR-CRM-004` + **zeramento da catraca `ARCH-004`**) | `PENDENTE` | `PENDENTE` | `PENDENTE` | `0/3` migradas | `PLANNED` |
| **Wave 6 (`WP-006`)** | **Módulo `comunicacao` + UI Final** (Outbox `MensagemDisparo`, 4 Hooks da Agenda/Fechamento, Campanhas, `HttpWebhookMessagingGateway` + fallback `wa.me`, abas CRM e UI Dia/Mês) | `PENDENTE` | `PENDENTE` | `PENDENTE` | `0/4` novas | `PLANNED` |

---

## 3. Matriz de Migração das Rotas por Wave (`src/app/api/**/route.ts`)

### Wave 1 (`WP-001`) — Limpeza de Rotas Órfãs (2 rotas)
| Rota (`src/app/api/...`) | Importa `db` Hoje? | Ação Planejada na Wave 1 |
| :--- | :---: | :--- |
| `route.ts` (`/api`) | Sim | **Remover rota órfã** e retirar da allowlist `ARCH-004` |
| `debug/route.ts` | Sim | **Remover rota de debug** e retirar da allowlist `ARCH-004` |

### Wave 2 (`WP-002`) — Subdomínio `financeiro` (8 rotas)
| Rota (`src/app/api/...`) | Importa `db` Hoje? | Correção Estrutural Aplicada na Migração para `src/modules/financeiro/` |
| :--- | :---: | :--- |
| `atendimentos/fechar/route.ts` | Sim | Migrar para `FecharAtendimentoUseCase` + `withSerializableTx` (**corrige `ARCH-005`**, adiciona **100% `valorGorjeta` para executora `BR-FIN-004`** e emite hook `atendimento.concluido`) |
| `saldos/pagar/route.ts` | Sim | Migrar para `PagarSaldoProfissionalUseCase` + `withSerializableTx` (**corrige `ARCH-005`** e impede saldo negativo sob concorrência) |
| `saldos/route.ts` | Sim | Migrar para `ConsultarSaldosUseCase` |
| `transacoes/[id]/estornar/route.ts` | Sim | Migrar para `EstornarTransacaoUseCase` + `withSerializableTx` |
| `financeiro/despesa/route.ts` | Sim | Migrar para `RegistrarDespesaUseCase` |
| `financeiro/fechamento-caixa/route.ts` | Sim | Migrar para `RegistrarFechamentoCaixaDiarioUseCase` + `ConsultarFinanceiroDiaUseCase` (UTC wall-clock `BR-FIN-009`) |
| `resumo/route.ts` | Sim | Migrar para `ConsultarResumoFinanceiroUseCase` (Dia e Mês com `getDayBoundsUTC` / `getMonthBoundsUTC` `BR-FIN-009`) |
| `historico/route.ts` | Sim | Migrar para `ConsultarHistoricoAtendimentosUseCase` (UTC wall-clock) |

### Wave 3 (`WP-003`) — Subdomínio `agenda` (14 rotas)
| Rota (`src/app/api/...`) | Importa `db` Hoje? | Correção Estrutural Aplicada na Migração para `src/modules/agenda/` |
| :--- | :---: | :--- |
| `agenda/disponibilidade/route.ts` | **Não** (Já fina) | Apontar para `ConsultarDisponibilidadeUseCase` em `src/modules/agenda` |
| `agenda/route.ts` | Sim | Migrar para `ListarAgendaSalaoUseCase` / `CriarAgendamentoInternoUseCase` (`withSerializableTx` + hook `agendamento.criado`) |
| `agenda/publica/route.ts` | Sim | **Unificar** com `agendar/[slug]` via `ConsultarCatalogoPublicoSalaoUseCase` e `CriarAgendamentoPublicoUseCase` (`DEC-022`) |
| `agendar/[slug]/route.ts` | Sim | **Unificar** com `agenda/publica` no mesmo caso de uso de `src/modules/agenda` |
| `agenda/reagendar/route.ts` | Sim | Migrar para `ReagendarAtendimentoUseCase` (**envolve verificação + update em `withSerializableTx`** + hook `agendamento.alterado`) |
| `agenda/reagendar-publico/route.ts` | Sim | Migrar para `ReagendarAtendimentoUseCase` (**em `withSerializableTx`** + hook `agendamento.alterado`) |
| `agenda/bloqueio/route.ts` | Sim | **Unificar** com `profissional/bloqueio` no `BloquearHorarioUseCase` (**em `withSerializableTx`** checando conflitos) |
| `profissional/bloqueio/route.ts` | Sim | **Unificar** com `agenda/bloqueio` no `BloquearHorarioUseCase` (forçando `profissionalId` da sessão `DEC-021`) |
| `agenda/cancelar/route.ts` | Sim | **Unificar** com `agenda/[id]/cancelar` no `CancelarAgendamentoUseCase` (`DEC-021` + hook `agendamento.alterado`) |
| `agenda/[id]/cancelar/route.ts` | Sim | **Unificar** com `agenda/cancelar` no `CancelarAgendamentoUseCase` |
| `agenda/status/route.ts` | Sim | **Unificar** com `agenda/[id]/status` no `AtualizarStatusAgendamentoUseCase` (`AgendamentoStatusMachine`) |
| `agenda/[id]/status/route.ts` | Sim | **Unificar** com `agenda/status` no `AtualizarStatusAgendamentoUseCase` |
| `agenda/[id]/upsell/route.ts` | Sim | Migrar para `GerenciarUpsellAgendamentoUseCase` (validando `salonId` do serviço/adicional) |
| `profissional/agenda/route.ts` | Sim | Migrar para `ListarAgendaProfissionalUseCase` |

### Wave 4 (`WP-004`) — Subdomínios `identidade` (7 rotas) & `catalogo` (7 rotas)
| Rota (`src/app/api/...`) | Módulo | Importa `db` Hoje? | Correção Estrutural Aplicada na Migração |
| :--- | :--- | :---: | :--- |
| `auth/logout/route.ts` | `identidade` | **Não** (Já fina) | Apontar para `identidade` |
| `auth/login/route.ts` | `identidade` | Sim | Migrar para `AutenticarUsuarioUseCase` (**exige `profissional.ativo === true`** quando `role === 'profissional'`) |
| `auth/registro/route.ts` | `identidade` | Sim | Migrar para `RegistrarSalaoUseCase` |
| `auth/aceitar-convite/route.ts` | `identidade` | Sim | Migrar para `AceitarConviteProfissionalUseCase` (**exige claim `purpose === 'invite'`** `DEC-023`) |
| `profissionais/convite/route.ts` | `identidade` | Sim | **Unificar** com `criar-acesso` no `EmitirConviteProfissionalUseCase` (emite JWT com `purpose: 'invite'`) |
| `profissionais/criar-acesso/route.ts` | `identidade` | Sim | **Unificar** com `profissionais/convite` |
| `salao/route.ts` | `identidade` | Sim | **Unificar** com `config/salao` em `ObterConfigSalaoUseCase` / `AtualizarConfigSalaoUseCase` |
| `config/salao/route.ts` | `identidade` | Sim | **Unificar** com `salao/route.ts` |
| `servicos/route.ts` | `catalogo` | Sim | Migrar para `GerenciarServicosUseCase` |
| `servicos/[id]/adicionais/route.ts` | `catalogo` | Sim | Migrar para `VincularAdicionalAoServicoUseCase` (**corrige IDOR `BR-TEN-002` validando `salonId` e `ativo: true` de ambos**) |
| `adicionais/route.ts` | `catalogo` | Sim | Migrar para `GerenciarAdicionaisUseCase` |
| `reguas/route.ts` | `catalogo` | Sim | Migrar para `GerenciarReguasComissaoUseCase` (`ReguaComissaoValidator` soma 100%) |
| `profissionais/route.ts` | `catalogo` | Sim | Migrar para `GerenciarProfissionaisUseCase` |
| `profissional/servicos/route.ts` | `catalogo` | Sim | Migrar para `ListarServicosExecutadosProfissionalUseCase` |
| `profissional/me/route.ts` | `catalogo` / `financeiro` | Sim | Migrar para `ConsultarPortalProfissionalMeUseCase` |

### Wave 5 (`WP-005`) — Subdomínio `clientes` (3 rotas — Zera a Catraca `ARCH-004`)
| Rota (`src/app/api/...`) | Importa `db` Hoje? | Correção Estrutural Aplicada na Migração para `src/modules/clientes/` |
| :--- | :---: | :--- |
| `clientes/route.ts` | Sim | Migrar para `GerenciarClientesUseCase` (com suporte a `optOutComunicacao`) |
| `clientes/[id]/historico/route.ts` | Sim | Migrar para `ObterFicha360ClienteUseCase` (**corrige datas para UTC wall-clock** via `agenda-time`) |
| `clientes/reativacao/route.ts` *(Nova)* | N/A | Criar Thin Handler delegando para `ListarFilaReativacaoUseCase` (`RetentionPolicy`: ciclo médio $\ge 2$ visitas ou 60d + travas `BR-CRM-004`) |

### Wave 6 (`WP-006`) — Subdomínio `comunicacao` (4 novas rotas `/api/crm/**`)
| Rota (`src/app/api/...`) | Caso de Uso em `src/modules/comunicacao/` |
| :--- | :--- |
| `crm/mensagens/route.ts` *(Nova)* | `EnviarMensagemDiretaCrmUseCase` + `ListarHistoricoMensagensUseCase` |
| `crm/reativacao/disparar/route.ts` *(Nova)* | `DispararReativacaoClientesUseCase` (individual/lote/auto via Webhook + link `wa.me`) |
| `crm/campanhas/route.ts` *(Nova)* | `CriarEDispararCampanhaUseCase` (com filtro anti-spam `BR-CRM-004`) |
| `crm/lembretes/processar/route.ts` *(Nova)* | `ProcessarLembretesAgendamentoUseCase` (hook `agendamento.lembrete`) |
