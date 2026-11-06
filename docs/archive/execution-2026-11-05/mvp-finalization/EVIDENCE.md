---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# Evidência de retomada — 2026-10-27

## Estado preservado

- Base publicada: `main`/`origin/main` em `ee09ad4`; Actions [40441869660](https://github.com/florianothyago/fechou-app/actions/runs/40441869660) confirmado success na retomada. Essa evidência é da base, não da nova branch.
- Branch atual: `codex/mvp-specs-20261027`. Specs e novo helper ainda locais, sem commit/push desta rodada no momento da retomada.
- Plano escrito: 23 specs (6 ARC, 4 CORE, 9 UI contando a microfatia UI-00.A, 4 OPS), contratos API/DTO, decisões, rastreabilidade, contrato de despacho e fila de 61 tarefas/pacotes. A fila não significa 61 funcionalidades novas nem 61 agentes: pacotes são despachados por microfatia.
- Implementação nova: somente **UI-00.A**, helper puro `src/features/shared/commands/command-intent.ts` e testes. O executor menor entregou 16 testes focais passando após revisão de casos de protótipo, payload JSON inválido, storage, recuperação, stale keys e limpeza por escopo.
- Ainda não implementados nesta rodada: UI-00.B/C, CID-A, FIN-A, demais CORE/ARC/UI/OPS; os novos endpoints de API-CONTRACTS são contratos propostos, não rotas existentes.

## Limites

UI-00.A ainda não é consumido por repasse, fechamento ou logout. Seus testes não provam AC-02 integral, dinheiro persistido, concorrência SQL, recuperação por UI ou produção. A base publicada já possui recibos/Outbox/Serializable, seis módulos, contratos tipados e quatro E2E iniciais; isso não será reconstruído por estes pacotes.

As revisões finais dos especialistas sobre o master foram interrompidas por limite de uso, depois de entregarem suas specs. O coordenador retomou a revisão estrutural, correções de referências e validação; não declarar revisão independente final concluída. Decisões de fuso/legado, caixa expandido, recuperação produtiva, identificação do salão e termos comerciais permanecem abertas.

## Registro por execução

A retomada executa novamente testes focais, arquitetura, TypeScript, validação do plano e gate completo quando o destino PostgreSQL for conferido. Resultados devem ser atualizados abaixo com seus limites, sem reutilizar PASS da base para aprovar a branch.

## Resultado da retomada

- Testes focais reexecutados: UI-00.A **16 PASS**, arquitetura **17 PASS**; TypeScript **PASS**.
- Suíte completa reexecutada: **46 arquivos / 391 PASS / 0 SKIP**, incluindo **61 PostgreSQL** após confirmação do destino E2E 55435.
- Validador de plano implementado e executado: 61 tarefas, 1 concluída localmente, DAG/referências/lote inicial válidos.
- UI-00.A permanece sem wiring em telas; nenhuma outra spec da nova rodada recebeu implementação de runtime.
- Specs/helper/validador continuam locais na branch; sem novo commit/push. Ver [STATUS](STATUS.md) para resumo por spec.

## Lote 1 executado — 2026-10-27 (substitui o estado de implementação acima)

Specs/helper commitados em `e5c7086`. Três executores menores trabalharam em worktrees distintas; revisão do coordenador exigiu correções de HeadersInit/abort/tokens na UI antes da integração. Commits integrados: CID-A `e81f0cf`, UI-00.B `28e8a59`, FIN-A `befb128`.

- 434 PASS/0 SKIP, 52 arquivos, 63 PostgreSQL; tsc/lint/build PASS; 4 Playwright PASS.
- CID-A: 7 testes focais, API /me compatível com salonId adicional, prova PG de tenant/papel/ator inativo.
- UI-00.B: 23 testes focais de transporte/erro/abort/estados/concorrência de leitura; ainda sem wiring nas telas.
- FIN-A: 6 testes focais de datas/leap year/zero/período inválido; prova PG de fechamento persistido, início inclusivo/fim exclusivo, isolamento e totais BRL.
- Arquitetura 19 PASS; sonda temporária com import Prisma em feature provocou exit1, regra ARCH-003 e annotation do path exato. Sonda removida; nova execução verde.
- CI com jobs separados e relatórios: [contrato e limites](CI.md). Ver Actions do SHA publicado para resultado remoto; PASS local não substitui esse resultado.

Próximo lote: TMP-A/ARC-00.A/UI-00.C. Demais specs/decisões permanecem como no STATUS; nenhum ambiente remoto, envio real ou aceite comercial foi inferido.

## Lote 2 executado — 2026-10-27

Base publicada `b9db760` (cinco jobs CI PASS). Branch `codex/mvp-batch2-20261027`. Worktrees do segundo lote preservadas. TMP-A `6d319a1`, ARC-00.A `99df668`, UI-00.C `2179169` com revisões posteriores na integração. Root integra sessão/logout e repasse no diretório canônico `src/features/finance/`.

- 478 PASS/0 SKIP, 57 arquivos, 63 PG; arquitetura19/tsc/lint/build PASS; cinco Playwright PASS.
- TMP-A8 em UTC/São Paulo: corrigida fração pré-epoch durante revisão; offset explícito não se passa por fuso IANA, horas locais ambíguas/inexistentes dão erro. Nenhum fuso default/schema/consumidor alterado.
- ARC-00.A8: tipos/validação de JSON/codec, null negado antes de decode, arrays com protótipo alterado negados. Ainda sem runner/ativação; limites de tipo genérico e primeira codificação documentados.
- UI-00.C14: revisão corrigiu clear de uma ação apagando outras, terminal sem recibo após remontagem e callback tardio pós-desmontagem. Limpeza de logout é por usuário+salão; sessão fornece escopo autenticado com erro explícito.
- Testes de sessão/logout10 e página financeira5. Falha inicial de leitura não vira zero; série gráfica usa datas ISO do servidor; valor anterior fica marcado em refresh falho. Página remontada por identidade não reaproveita dados de outra conta.
- E2E financeiro novo: resposta real200 descartada após commit, reload e retry com key/body idênticos, 6000→4000 centavos, um ledger -2000, recibo2000/4000, confirmação permanece com refresh503 e saída limpa só escopo atual. Somente transporte foi interceptado; operações e conferência usam PostgreSQL real descartável.
- Um erro de tipo na própria fixture negativa de array foi corrigido antes do build/E2E aprovado. Nenhum gate foi relaxado.

Próximo lote: ARC-00.B/CID-B/UI-06.A. Integrações financeiras restantes e E2E06/07/08 integrais continuam pendentes; não generalizar a prova de repasse para todo o MVP. Consultar Actions do SHA publicado para aprovação remota.

## Lote 3 executado — 2026-10-27

Branch `codex/mvp-batch3-20261027`; base publicada `e2373c7`. Commits da rodada: plano `4460e40`, CID-B `7a559bb`, FIN-C `6608722`, UI-06.A `f5b6117`, fechamento A/B `ae1ed91` e integração de roots/endpoint/E2E.

- **518 PASS/0 SKIP** em 63 arquivos, incluindo **65 PostgreSQL** no destino descartável `127.0.0.1:55435/fechou_e2e` (PostgreSQL 16.15, container `82b4c29b7f62`); arquitetura **19 PASS**, TypeScript, lint, build, `check:plan` e `worker:communication:check` PASS.
- **7 Playwright E2E PASS**, incluindo os dois novos cenários em `tests/e2e/closing-recovery.spec.ts`:
  - Gestora e profissional fecham atendimento com perda de resposta após commit real (HTTP 200 abortado no navegador), atendimento movido para fora da agenda do dia e retomado via `GET /api/atendimentos/[id]/fechamento` com a mesma `Idempotency-Key` e payload.
  - Verificação SQL direta de `Pagamento` (23000 centavos = 20000 serviço + 3000 gorjeta), `Comissao` e `beneficiarios` (soma 20000), `DomainEventOutbox` (`atendimento.concluido`), `Ledger` (`receita` 23000) e `idempotent_operations` (`fechar:<id>`).
  - Isolamento entre salões (`404` para atendimento de outro salão) e revogação imediata após inativação da profissional (`403` tanto para retry de fechamento quanto para leitura do contexto/recibo, sem efeitos colaterais).
  - Verificação de ausência de overflow horizontal em 360px e 320px nas telas de gestora e profissional.
- Limites preservados: prévia `FIN-B` e matriz completa `UI-05.D` continuam pendentes; `UI-05.FINAL`, `UI-06.FINAL`, `UI-I` e `API-I` permanecem parciais. Consultar GitHub Actions do SHA publicado para confirmação remota do CI.

## Lote 4 executado — 2026-10-27

Branch `codex/mvp-batch4-20261027`; base publicada `e4ca567` (merge do lote 3). Commits de microfatias da rodada: `ARC-00.B` (`3467856`), `FIN-B` (`18d942e`), `UI-03.A` (`595a534`), acrescidos de `ARC-00.C` (prova PostgreSQL de `PrismaOperationRunner`), endpoint HTTP `POST /api/atendimentos/previa` e integração `UI-05.C` no `ClosingFlow`.

- **534 PASS/0 SKIP** em 65 arquivos, incluindo **67 PostgreSQL** no destino descartável `127.0.0.1:55435/fechou_e2e` (PostgreSQL 16.15, container `82b4c29b7f62`); arquitetura **19 PASS**, TypeScript, lint, build, `check:plan` e `worker:communication:check` PASS.
- **7 Playwright E2E PASS** (12.5s), mantendo os cenários de autenticação, isolamento, repasse financeiro e recuperação de fechamento para gestora e profissional verdes.
- `ARC-00.B` + `ARC-00.C`: `PrismaOperationRunner<Tx>` implementa `IDurableOperation<Tx>` e `IUnitOfWork<Tx>`, delegando `executeOperation` legado para o mesmo núcleo sem duplicar algoritmo. Provados `AC-00.1..8` em `src/shared/events/__tests__/outbox.test.ts` (7 PASS) e `tests/integration/outbox.test.ts` (14 PASS PostgreSQL): port tipado sem Prisma, rollback completo em falha, autorização no replay antes de `codec.decode`, conflito em payload divergente, JSON em centavos (`E-13`), recibo obrigatório em no-op (`E-14`), `Clock` técnico fixado e equivalência exata de envelopes (`request_fingerprint`, `result`, `occurred_at`) entre legado e runner novo.
- `FIN-B` + `POST /api/atendimentos/previa` + `UI-05.C`: prévia transacional `Serializable` sem efeitos colaterais (`unit: 'BRL'`, `previewVersion` SHA-256 canônico sobre snapshot do atendimento, serviço, adicionais, réguas e inputs). No fechamento (`fechar`), `expectedPreviewVersion` opcional rejeita snapshot alterado na primeira mutação com `409 PREVIEW_SUPERADA` (zero escrita) e preserva o recibo original no replay mesmo após alteração posterior do catálogo (`tests/financial-preview.test.ts` 4 PASS + `tests/integration/financial.test.ts` 9 PASS). `ClosingFlow` carrega prévia do servidor, envia `expectedPreviewVersion` ao confirmar e recarrega a nova prévia automaticamente quando recebe `409` (`src/features/closing/closing-flow.test.ts` 8 PASS).
- `UI-03.A`: extração de clients Zod, `createAgendaReadBlock` e `AgendaCalendarView` em `src/features/agenda/`, distinguindo erro de leitura e estado vazio sem exibir grade/slots vazios falsos (`src/features/agenda/agenda-read.test.ts` 5 PASS).
- Fila atualizada: 61 pacotes, **15 concluídos/verificados localmente**. Próximo lote independente sem conflito de ownership: `CID-C`, `FIN-E`, `AG-A`.

## Lote 5 (Marco Contínuo) executado — 2026-10-27

Branch `codex/mvp-stream-20261027`; base publicada `062a9e5` (merge do lote 4). Oito pacotes implementados e commitados atomicamente: `AG-A` (`48cbd87`), `FIN-E` (`e6c36c4`), `CID-C` (`ddea53e`), `AG-B` (`df6ba45`), `CRM-A` (`1135a12`), `ARC-03.L` (`6afad77`), `ARC-03.I` (`1ee9d41`) e `ARC-03.C` (`4fc6721`).

- **558 PASS/0 SKIP** em 70 arquivos, incluindo **79 PostgreSQL** no destino descartável `127.0.0.1:55435/fechou_e2e`; arquitetura **19 PASS**, TypeScript, lint e `check:plan` PASS.
- `AG-A` + `AG-B`: consulta pública `publicBookingSummary` via grant verificável sem vazar dados internos do salão (`tests/booking-summary.test.ts` 7 PASS) e validação transacional de identidade ativa em `create`/`change`/`block`/`unblock` e replay da agenda (`tests/integration/agenda.test.ts` 35 PASS).
- `FIN-E`: paginação cursor-based determinística (`createdAt DESC, id DESC`, limite `1..100`) e cálculo explícito de `canReverse`/`reverseDisabledReason` sobre `Ledger` e `SaldoProfissional` (`tests/financial-movements.test.ts` 4 PASS).
- `CID-C`: `normalizeEmail`, `auditEmailCollisions`, `InMemoryIdentityRateLimiter` com chave pseudonimizada (HMAC-SHA256) e relógio injetado, e token single-use com hash SHA-256 (`tests/identity-abuse.test.ts` 41 PASS).
- `CRM-A`: reprodução e correção de `H-02` em `PrismaComunicacaoRepository.claimMessage`, revalidando estado/horário/cliente/evento do agendamento antes do envio externo e marcando mensagens obsoletas como `BLOQUEADO_REGRA` (`EVENTO_SUPERADO`) (`tests/integration/comunicacao.test.ts` 12 PASS PostgreSQL).
- `ARC-03.L/I/C`: orquestração transacional extraída para a camada de aplicação em `clientes` (`ClienteTx`), `identidade` (`RegistrationTx`, `IdentityTx`) e `catalogo` (`CatalogoTx`), com validação `CID-B` ativa (`tests/integration/clientes.test.ts` 25 PASS, `tests/integration/identity-application.test.ts` 61 PASS, `tests/integration/catalog-application.test.ts` 56 PASS).
- Fila atualizada: 61 pacotes, **23 concluídos/verificados localmente**. Próximo lote independente: `ARC-01`, `ARC-02`, `ARC-04`.

## Lote 6 (Marco Contínuo) executado — 2026-10-27

Branch `codex/mvp-stream-batch6-20261027`; base publicada `876922c` (merge do marco 5). Nove pacotes implementados e commitados atomicamente: `ARC-01` (`df2d186`), `ARC-02` (`7534f02`), `ARC-04` (`af48360`), `ARC-05` (`99855b1` + `1473c9f`), `UI-01.A` (`18ba241`), `UI-02.A` (`4d67cb9`), `UI-04.A` (`ba55ee4`), `UI-07.A` (`2f2f6c1`) e `OPS-A` (`9867677`).

- **581 PASS/0 SKIP** em 74 arquivos, incluindo **79 PostgreSQL** no destino descartável `127.0.0.1:55435/fechou_e2e`; arquitetura **21 PASS** (`ARCH-001..007`), TypeScript, lint, `worker:communication:check` e `check:plan` PASS.
- `ARC-01` + `ARC-02` + `ARC-04` + `ARC-05`: conclusão integral da frente arquitetural `ARC-00..05`. Orquestração transacional de `financeiro` (`FinanceiroTx`, `computeClosingPlanOnTx`, `FinanceiroUseCases`), `agenda` (`AgendaTx`, `CriarReservaUseCase`, `AlterarReservaUseCase`, `BloquearHorarioUseCase`, `AgendaUseCases`) e `comunicacao` (`ComunicacaoTx`, `planHookOnTx`, `claimMessageOnTx`, `buildMessageCompletion`, `prepareCommunicationWithRunner`, `emitRemindersWithRunner`) extraída para a camada de aplicação; sentinela `ARCH-007` (`validateAdapterResponsibility`) + casos negativos adicionados em `src/__tests__/architecture/dec-024-architecture.test.ts` e matriz documentada em `docs/Architecture.md` e `docs/Technical-Guidelines.md`.
- `UI-01.A` + `UI-02.A` + `UI-04.A` + `UI-07.A`: conclusão de 100% das extrações iniciais de `src/features/**` sem tocar em roots (`UI-I`), com 16 novos testes jsdom cobrindo `AC-U01.1` (`identity-account.test.ts` 4 PASS), `AC-U02.1` (`booking-read.test.ts` 5 PASS), `AC-U04.1` (`professional-portal.test.ts` 4 PASS) e `AC-U07.1` (`crm-customers.test.ts` 3 PASS).
- `OPS-A`: logs estruturados sanitizados (`formatSanitizedWorkerLog` com bloqueio de corpo de mensagem, telefone, link e segredos), correlação por ciclo (`wrk-*`), métricas e classificação de backlog (`idle`, `ready`, `provider_disabled`, `backlog_stalled`, `attention_uncertain`), flags `--check` e `--once` em `scripts/communication-worker.ts` e runbook operacional em `docs/specs/mvp-v3/operations/WORKER-RUNBOOK.md` (`ComunicacaoWorker.test.ts` 4 PASS + `comunicacao.test.ts` 12 PASS PG).
- Fila atualizada: 61 pacotes, **32 concluídos/verificados localmente**. Próximo lote independente: `DEP-A`, `ENV-A`, `QA-A`.

## Inventário e Rastreabilidade por Critério (`QA-A` — `AC-OPS2.1`) — 2026-10-27

Vinculação auditável de cada critério `IMP-01..12`, `E2E-01..12` e `T-01..10` ao caso/arquivo de teste real, camada de prova (Unit/DOM, PostgreSQL `127.0.0.1:55435/fechou_e2e` ou Playwright Browser) e limite explícito no SHA atual:

### 1. Matriz `IMP-01..12` $\rightarrow$ Casos Reais e Limites

| Critério | Camada Provada | Arquivo / Caso de Teste Real | Resultado Atual | Limite Explícito / Pendência |
| --- | --- | --- | :---: | --- |
| **IMP-01 (`AC-01.1..4` / `T-01..10`)** | Unit (`TMP-A`) + PG parcial | `tests/civil-context.test.ts` (8 PASS em UTC e `America/Sao_Paulo`: DST gaps/folds, anos `0000`/`0099`, offset explícito rejeitado); `tests/integration/financial.test.ts` (`EC-WP2-07` `23:30 UTC`) | **Parcial (`TMP-A` PASS)** | Mudança de schema/fonte de fuso por salão (`TMP-B`) e adoção em `FIN-D`/`AG-TIME`/`CRM-B`/`CID-D` aguardam decisão `D-01`. |
| **IMP-02 (`AC-02.1..4`)** | Unit + PG + Browser E2E | `src/features/shared/commands/__tests__/command-intent.test.ts` (16 PASS); `src/features/shared/commands/__tests__/use-command-controller.test.ts` (14 PASS); `tests/integration/outbox.test.ts` (14 PASS PG `AC-00.1..8`); `tests/e2e/finance-repasse-recovery.spec.ts` (1 PASS E2E); `tests/e2e/closing-recovery.spec.ts` (2 PASS E2E) | **Parcial avançado** | Repasse, fechamento (gestora/profissional) e logout provados fim a fim com SQL em centavos; falta estender wiring para as demais mutações em `UI-I`. |
| **IMP-03 (`AC-03.1..5`)** | Unit + DOM + PG + Browser E2E | `tests/identity-session-scope.test.ts` (`CID-A`); `tests/identity-active-session.test.ts` (`CID-B` 18 PASS); `tests/identity-abuse.test.ts` (`CID-C` 41 PASS); `src/features/identity/identity-account.test.ts` (`UI-01.A` 4 PASS); `tests/integration/identity-application.test.ts` (5 PASS PG); `tests/e2e/auth-tenant.spec.ts` (4 PASS E2E) | **Parcial (`AC-03.1..4` provados; `AC-03.5` bloqueado)** | `AC-03.5` (recuperação de senha com canal real e revogação de sessão em banco) depende de `D-03`. |
| **IMP-04 (`AC-04.1..4`)** | Unit + DOM + PG | `tests/convite-onboarding.test.ts`; `tests/servicos-crud.test.ts`; `tests/integration/catalog-application.test.ts` (4 PASS PG `ARC-03.C`); `src/features/identity/identity-account.test.ts` | **Parcial** | Falta `CID-D` (prontidão pós-`D-01`), `UI-01.FINAL` e cenário de navegador `E2E-02` (`QA-B`). |
| **IMP-05 (`AC-05.1..4`)** | Unit + DOM + PG | `tests/booking-summary.test.ts` (`AG-A` 7 PASS); `src/features/booking/booking-read.test.ts` (`UI-02.A` 5 PASS); `src/features/agenda/agenda-read.test.ts` (`UI-03.A` 5 PASS); `src/features/professional/professional-portal.test.ts` (`UI-04.A` 4 PASS); `tests/integration/agenda.test.ts` (35 PASS PG `AG-B` + `ARC-02`) | **Parcial** | Regras transacionais, grants e extrações iniciais provadas; faltam `UI-02/03/04.FINAL`, rota de resumo público em `API-I` e navegador `E2E-03..06` (`QA-B`). |
| **IMP-06 (`AC-06.1..4`)** | Unit + DOM (mock) + PG + Browser E2E (parcial) | `tests/fechar-atendimento.test.ts` (unit, Prisma mockado); `tests/financial-preview.test.ts` (`FIN-B` 4 PASS, unit); `src/features/closing/closing-flow.test.ts` (`UI-05.A..D` 9 casos DOM jsdom com `fetch` e recibos **mockados**: prova renderização/fluxo, não cálculo financeiro); `tests/integration/financial.test.ts` (9 casos PG: `EC-WP2-01/02/03/05/06/07`, `FIN-B` prévia/`409 PREVIEW_SUPERADA`, `AC-01.1`, `AC-01.5`; sublocada coberta apenas em `EC-WP2-03` e em unit mockado); `tests/e2e/closing-recovery.spec.ts` (2 casos E2E + SQL) | **Parcial (`UI-05.FINAL` NÃO concluído)** | Browser real percorreu só: R$200 régua 30/20/50, gorjeta R$30, total R$230, retry com mesma chave, recibo, 404/403 cross-tenant/inativo, viewports 360/320. Matriz fornecedora, assistente R$15, desconto, valor zero, sublocada e `409 PREVIEW_SUPERADA` **não** têm cenário de browser; no DOM aparecem só com recibo mockado (`UI-05.D`) e no PG apenas parcialmente. Atualização marco8: opções conectadas na gestora e matriz base browser+SQL provada; demais cenários pendentes, aceite por AC-U05.1..3 e verificação de teclado/foco, zoom 200% e screenshot sanitizado (spec UI-05). |
| **IMP-07 (`AC-07.1..4`)** | Unit + DOM + PG + Browser E2E | `tests/saldos-pagar.test.ts`; `tests/financial-movements.test.ts` (`FIN-E` 4 PASS); `src/features/finance/` + `tests/financeiro-page.test.tsx` (`UI-06.A`); `tests/integration/financial.test.ts` (`EC-WP2-05..07`); `tests/e2e/finance-repasse-recovery.spec.ts` (1 PASS E2E) | **Parcial (`AC-07.2` bloqueado)** | Repasse, despesa, estorno único e fechamento diário simples provados em PG; conferência de caixa expandida (`CAX-B` / `AC-07.2`) depende de `D-02`. |
| **IMP-08 (`AC-08.1..4`)** | Unit + DOM + PG | `tests/financial-series.test.ts` (`FIN-A` 6 PASS); `src/features/shared/http/__tests__/` (`UI-00.B` 23 PASS); `tests/financeiro-page.test.tsx` (5 PASS) | **Parcial** | Série de 7 dias civis, zeros explícitos e proteção de estado de leitura provados; corte temporal por fuso do salão (`FIN-D`) depende de `D-01`. |
| **IMP-09 (`AC-09.1..4`)** | Unit + DOM + PG | `src/modules/comunicacao/application/use-cases/__tests__/ComunicacaoWorker.test.ts` (`OPS-A` 4 PASS); `src/features/crm/crm-customers.test.ts` (`UI-07.A` 3 PASS); `tests/integration/clientes.test.ts` (`ARC-03.L` 4 PASS PG); `tests/integration/comunicacao.test.ts` (`CRM-A` + `ARC-04` 12 PASS PG) | **Parcial** | Revalidação `H-02` (`EVENTO_SUPERADO`), leases, logs sanitizados e leitura/cadastro CRM provados; faltam `CRM-B` (pós-`D-01`), `UI-07.FINAL` e `E2E-09/10` (`QA-B`). |
| **IMP-10 (`AC-10.1..4`)** | Harness + Browser E2E + PG | `tests/e2e/auth-tenant.spec.ts` (4 PASS); `tests/e2e/finance-repasse-recovery.spec.ts` (1 PASS); `tests/e2e/closing-recovery.spec.ts` (2 PASS) | **Parcial (7 cenários E2E ativos)** | `QA-A` inventariado; expansão dos arquivos restantes de `E2E-02..12` pertence a `QA-B` após `UI-I` e `CI-A`. |
| **IMP-11 (`AC-11.1..4`)** | Axe + Viewport + Teclado E2E | `tests/e2e/auth-tenant.spec.ts` (axe + teclado + 360px); `tests/e2e/closing-recovery.spec.ts` (Enter/Escape + 360px/320px sem overflow); `tests/e2e/finance-repasse-recovery.spec.ts` (390px sem overflow) | **Parcial** | Teclado e reflow provados em login, fechamento e repasse; ensaio moderado com usuárias reais pertence a `QA-C` / `PIL-A`. |
| **IMP-12 (`AC-12.1..4`)** | Worker + Restore PG | `scripts/communication-worker.ts --check` + `WORKER-RUNBOOK.md` (`OPS-A`); `scripts/pilot-restore-rehearsal.mjs` + `RESTORE-EVIDENCE.md` (`BKP-A` 497ms PASS) | **Parcial (`OPS-A` e `BKP-A` provados localmente)** | Paginação transversal (`OPS-B`) e benchmark de volume (`OPS-C`) dependem de `UI-I`. |

### 2. Status Individual `E2E-01..12` (`QA-A`)

| ID | Jornada | Arquivo / Caso Atual | Status | Próxima Ação (`QA-B`) |
| --- | --- | --- | :---: | --- |
| **E2E-01** | Cadastro, login, logout e credencial inválida | `tests/e2e/auth-tenant.spec.ts` | **PASS (Parcial)** | Adicionar caso de sessão inativada após wiring `UI-01.FINAL`. |
| **E2E-02** | Onboarding, catálogo e convite de profissional | Coberto em integração (`tests/convite-onboarding.test.ts`, `catalog-application.test.ts`) | **Pendente Browser** | Criar `tests/e2e/catalog-onboarding.spec.ts` em `QA-B`. |
| **E2E-03** | Operação interna de agenda e cliente | Coberto em PG (`tests/integration/agenda.test.ts`, `clientes.test.ts`) | **Pendente Browser** | Criar `tests/e2e/agenda-operations.spec.ts` em `QA-B`. |
| **E2E-04** | Reserva pública por slug | Coberto em PG/DOM (`booking-read.test.ts`, `agenda.test.ts`) | **Pendente Browser** | Criar `tests/e2e/booking-public.spec.ts` em `QA-B`. |
| **E2E-05** | Gestão pública por `bookingGrant` (resumo/remarcar/cancelar) | Coberto em PG (`tests/booking-summary.test.ts`, `agenda.test.ts`) | **Pendente Browser** | Incluir ciclo completo do grant em `booking-public.spec.ts` após rota `API-I`. |
| **E2E-06** | Recuperação idempotente de comando após falha de rede | `tests/e2e/finance-repasse-recovery.spec.ts` (1 PASS) + `tests/e2e/closing-recovery.spec.ts` (2 PASS) | **PASS (Repasse + Fechamento)** | Estender disputa de slot B$\rightarrow$B/B$\rightarrow$C no browser em `QA-B`. |
| **E2E-07** | Atendimento, fechamento, gorjeta, comissão e reconciliação SQL | `tests/e2e/closing-recovery.spec.ts` + `tests/integration/financial.test.ts` + `closing-flow.test.ts` | **Parcial Browser** | Completar matriz financeira UI-05.D com fornecedor/assistente e SQL; recuperação básica já coberta. |
| **E2E-08** | Caixa, pagamento de saldo (repasse) e estorno | `tests/e2e/finance-repasse-recovery.spec.ts` (repasse) + `tests/integration/financial.test.ts` (caixa/estorno) | **Parcial Browser** | Completar UI de estorno/caixa em `UI-06.FINAL` e `closing-finance.spec.ts`. |
| **E2E-09** | CRM, opt-out e campanha manual/assistida | Coberto em PG (`tests/integration/comunicacao.test.ts`) e DOM (`crm-customers.test.ts`) | **Pendente Browser** | Criar `tests/e2e/crm.spec.ts` após `UI-07.FINAL`. |
| **E2E-10** | Worker de comunicação com provedor HTTP local, lease e retry | Coberto em PG (`tests/integration/comunicacao.test.ts` 12 PASS + `ComunicacaoWorker.test.ts` 4 PASS) | **PASS (Integração PG + Fake HTTP)** | Integrar verificação no pipeline E2E (`CI-A` / `QA-B`). |
| **E2E-11** | Isolamento multi-tenant e revogação de papel/profissional | `tests/e2e/auth-tenant.spec.ts` + `tests/e2e/closing-recovery.spec.ts` (404 cross-tenant + 403 profissional inativa) | **PASS** | Manter em todas as novas specs de `QA-B`. |
| **E2E-12** | Responsividade mobile (`360px`/`320px`) e consistência temporal | `auth-tenant.spec.ts` + `closing-recovery.spec.ts` + `finance-repasse-recovery.spec.ts` + `civil-context.test.ts` | **Parcial** | Consolidar `time-accessibility.spec.ts` após decisão `D-01`. |


### 3. Mapa de pendências `UI-05.FINAL` / claims `IMP-06` e `E2E-07` (revisão `QA-A`, sem execução de PG/E2E)

- **Camadas:** `closing-flow.test.ts` = DOM com dados mockados (não prova dinheiro); `financial.test.ts` = comportamento PostgreSQL via rotas/casos de uso; `closing-recovery.spec.ts` = único trecho percorrido em browser.
- **Contagens conferidas por leitura:** `closing-flow.test.ts` 9 `it`; `financial.test.ts` 9 `it` (texto anterior dizia 10); `closing-recovery.spec.ts` 2 `test`. Resultados PASS vêm de execuções registradas, não reexecutadas nesta revisão.
- **P1** Cenários de browser+SQL (centavos) para matriz UI-05.D: fornecedora, assistente + taxa R$15, desconto, valor zero, sublocada com/sem financeiro, concorrência (`QA-B`).
- **P2** Browser: `409 PREVIEW_SUPERADA` com recarga da prévia (hoje só DOM mock + PG de API).
- **P3** `UI-I.5`: resolvido para gestora no marco8 (`b3968eb`), com opções ativas do salão e prova browser+SQL. Não ampliada a permissão profissional.
- **P4** Aceites AC-U05.1..3 registrados por AC; verificação manual de teclado/foco/Escape, zoom 200%, reflow 320px e screenshot sanitizado (só 360/320 sem overflow está automatizado).
- **P5** Confirmar remotamente no CI o SHA publicado; coordenador deve reexecutar os gates (esta revisão não rodou PG/E2E/build).

## Marco 7 — validação do coordenador em 2026-10-28

- 582 Vitest PASS/0 SKIP, 74 arquivos, PostgreSQL descartável verificado 127.0.0.1:55435/fechou_e2e (PG16.15, container82b4c29b7f62); arquitetura21/reporter3/tipos/build PASS. Lint sem erros, um aviso de navegação em config-drawer.tsx.
- Browser final **7/7 PASS (14s)**. Inicialmente 6/7 por fixture SP versus dia UTC default da agenda; tentativa intermediária falhou por supor que o campo `data` era ISO quando é texto localizado. Correção final mantém contrato UTC atual e exige presença do ID na resposta real autenticada. D-01 continua aberta; não é prova da consistência temporal completa do produto.
- DEP-B `357291a`: audit produção zero achados mesmo mantendo Prisma CLI em dependencies; instalação real npm10 full/omit=dev, Prisma generate e CLI Node22 comprovados com limites em operations/DEPENDENCY-VALIDATION.md. CI-A `6e82a7f`: ARCH-007 agora obrigatória no reporter, título da sentinela alinhado e caso negativo específico.
- ENV-A/COM-A são preparação, BKP-A é ensaio local histórico documentado (não reexecutado nesta retomada). UI-05.FINAL segue parcial: dados DOM mockados não cobrem a matriz real e os roots não fornecem assignmentOptions.
- Fila reconciliada em 39/61 pacotes verificados localmente. Autorização de merge/push vigente; resultado remoto deve ser conferido no SHA do PR/publicação, sem inferir deploy ou aceite do salão.

## Marco 8 — UI-I.5 / UI-05.D matriz base em navegador real — 2026-10-28

Implementação `b3968eb` sobre main1732f78 (marco7, PR#4/CI5 jobs success). 584 Vitest PASS/0 SKIP/74 arquivos, arquitetura21/tipos/build PASS, lint sem erros e um aviso existente, **8 Playwright PASS**. Destino PostgreSQL descartável 127.0.0.1:55435/fechou_e2e conferido; gateway externo desligado.

- `closing-flow.test.ts` agora11 casos: leitura administrativa é opcional e restrita à gestora; falha503 impede fechamento sem dados e retry restaura opções; ator profissional não chama GET /api/profissionais. Server permanece autoridade de elegibilidade e distribuição.
- `closing-recovery.spec.ts` agora3 cenários (mais4 auth e1 repasse =8): novo teste usa UI real para selecionar fornecedora/assistente/taxa15, serviço200/gorjeta30 e prévia versionada. SQL via Prisma sem normalização confirma recebimento23000, salão6000, fornecedora4000, executora11500, assistente1500 centavos, soma23000 e um pagamento/recibo/evento. Opções não incluem profissional inativa nem profissional de outro salão.
- Fechamento com fornecedor/assistente está ligado à página gestora. UI-05.FINAL continua parcial: P1 matriz base resolvida; faltam desconto/zero/modos de adicionais/sublocada/concorrência browser, P2 409 browser e demais aceites. P3 wiring da gestora resolvido; escopo profissional não foi ampliado.
- Worker de preparo Gemini4 Argon Medium no terminal lateral atingiu quota, sem modificar código; coordenador executou diretamente. Fila permanece39/61, sem transformar microfatias em novos pacotes concluídos.

## Levantamento documental — resíduos de UI e autenticação — 2026-10-28

Sobre main0a972fc, sem mudança de runtime. Arquitetura21 PASS nesta consulta; check:plan estrutural. Gates584/8 permanecem a evidência da entrega anterior, não foram reexecutados para esta análise.

- Busca por símbolos/imports: ProfessionalPortalView, AccountAccessShell, BookingSlotsGrid, CustomerListView e AgendaCalendarView aparecem em definições/testes, sem integração nas páginas/roots pesquisados. Contagens de linhas/fetch no relatório são indícios de responsabilidade ainda concentrada, não avaliação automática de qualidade.
- Composição identidade/index.ts fornece repo+crypto ao IdentidadeUseCases, cujo rateLimiter é opcional. Sem essa injeção enforceRateLimit retorna imediatamente. Isso qualifica os claims CID-C/IMP-03: mecanismo testado não equivale a proteção ativa da rota. Recuperação segue sem fluxo completo localizado; D-03 não resolvida.
- Pesquisa de opções em documentação oficial (URLs e trade-offs no relatório), sem medição de mercado, cotação, instalação de fornecedor ou migração. Brain consultado para propósito/papéis, não estado atual de código.
- Proposta rastreada nos22 pacotes restantes em REFACTOR-AND-JOURNEYS-2026-10-28.md. Não há novos IDs nem aceites promovidos por essa proposta.
