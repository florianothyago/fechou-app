---
tags: [fechou, testing, architecture-tests, fitness-functions, vitest, dec-024]
created: 2026-07-21
updated: 2026-11-06
status: vigente
---

# Testing.md — Estratégia de Testes e Fitness Functions Arquiteturais

## Complementos implementados — 2026-11-06

As quatro [specs QAX](specs/mvp-v3/corrections/README.md#complementos-qa-detalhados-e-implementados) foram detalhadas e implementadas conforme autorização de Thyago. [Evidência por cenário e baseline](quality/QA-EXTENSIONS-2026-11-06.md): consentimento, histórico após inativação, recorrências/CSV e proveniência/cobertura. Novos17 casos PostgreSQL e3 de proveniência; corrigida a falta do registro de operação pai do evento de despesa, na mesma transação.

- `npm run test:integration:e2e`: integração na instância exclusiva55435, identidade e migrations verificadas sem aplicação/reset. Execução final101 PASS/0 SKIP. O runner habitual `test:integration` continua em55434 e não deve ser confundido com este destino.
- Seleção focal por nome: `npm run test:integration:e2e -- -t 'CON-'` (ou HIS-/REC-/CSV-). Caminho adicional ao runner é união com a pasta inteira, não filtro exclusivo de arquivo; limitação menor registrada.
- `npm run test:coverage -- --maxWorkers=2`: suíte comum1104 PASS/98 SKIP, medindo todo src TS/TSX, incluindo features/proxy/pages e excluindo testes/declarações. Baseline70,18% linhas,61,02% branches. Integração e Playwright ficam fora dessa instrumentação; não interpretar os percentuais como adequação ou prontidão.
- Auditoria E2E agora registra SHA real, dirty e hash do script. Execução nova13 PASS/5 FAIL pelos mesmos cenários conhecidos; não foram ocultados ou reclassificados. Build, arquitetura21, tipos e lint aprovados nesta rodada.

Os resultados abaixo preservam a história das revisões anteriores; o estado atual é STATE e o relatório QAX acima. Nenhum dos nove achados do produto foi encerrado por estes complementos.

## Revisão de cobertura por jornada — 2026-11-06

O [diagnóstico independente de QA](quality/QA-COVERAGE-2026-11-06.md) avalia a força das asserções e a ligação entre regra, API, banco e tela. O [pacote COR-01..07](specs/mvp-v3/corrections/README.md) recebe as precisões recomendadas. Quantidade de testes e cobertura de linhas não comprovam, sozinhas, a jornada.

Execução desta revisão sobre `b69d970`, sem alterar código/testes: suíte comum com 1.101 PASS / 81 SKIP; execução separada de `tests/integration` com 84 PASS / 0 SKIP, no alvo E2E `127.0.0.1:55435/fechou_e2e` validado, com 37 migrations alinhadas. Os 84 incluem os 81 opt-in e três casos já coletados na suíte comum; não somar as contagens como testes únicos. A classificação de prova real ou simulada deve ser feita por caso, inclusive dentro de `tests/integration`.

A integração foi executada com ambiente E2E explícito após `npm run db:e2e:verify`, sem usar o banco demo de desenvolvimento em 55434. O comando habitual `npm run test:integration` continua apontando ao destino 55434: conferir uso/identidade antes de chamá-lo. Não foram aplicadas migrations, seed global ou mensagens externas nesta revisão. E2E não repetido; último resultado permanece 13 PASS / 5 FAIL da auditoria.

O CI versionado tem jobs separados de qualidade, integração PostgreSQL e E2E; conferir configuração não demonstra que uma execução remota passou. A revisão não consultou o histórico remoto dos jobs.

## Auditoria atual — 2026-11-06

[Como conferir a API manualmente](reference/API-MANUAL.md): inspecionar requisições no navegador ou autenticar via cookie e usar cURL. O auxiliar `scripts/auditoria-api-login.py` só faz login local; senha e cookie não são impressos.

A auditoria reproduzível está em `tests/e2e/auditoria-mvp.spec.ts`, executada por `npm run test:e2e` no destino exclusivo 55435 com massa própria. Inclui jornadas UI, matriz API, comparação com SQL e casos de concorrência/repetição/sessão. Testes novos podem ficar vermelhos por falhas reproduzidas do produto: consultar o [relatório](archive/AUDIT-MVP-2026-11-06.md) antes de interpretar uma falha como defeito do teste ou reduzir sua exigência. Isso não autoriza corrigir o produto antes da apresentação dos achados.

As contagens e tempos das seções datadas abaixo são históricos; o estado vigente está em [STATE](execution/STATE.md).

> **Objetivo deste documento:** Especificar a pirâmide de testes nas 4 camadas da `DEC-024` e as **6 Fitness Functions de Arquitetura (`ARCH-001` a `ARCH-006`)** executadas via `npm run test:arch` para garantir que nenhum agente ou modelo viole os padrões arquiteturais do **Fechou**.

---

## Evidência atual — 2026-10-26

O [acabamento arquitetural](archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md) acrescenta quatro testes de sentinelas/negativos (ports sem `any`/HTTP/Prisma e fachada sem reexport de infraestrutura) e nove testes de aplicação. Resultado: 375 PASS/0 SKIP, incluindo 61 PostgreSQL no destino E2E 55435 verificado; arquitetura 17 PASS. A cobertura agora inclui `src/modules/**` e `src/shared/**`, sem meta percentual inventada. TypeScript/lint/build/worker-check e quatro E2E Playwright PASS; detalhes no relatório. O histórico abaixo continua datado.

## 1. Comandos Oficiais de Verificação (Gates)

Revisão atual (2026-10-20): a entrega das waves foi complementada pelo harness de `0d2d214`. `npm run test:e2e` existe e executa quatro casos iniciais de autenticação/isolamento/acessibilidade; as demais jornadas da [spec temporal e E2E](archive/execution-2026-11-05/SPEC-CIVIL-TIME-E2E.md) continuam pendentes. O smoke de #012 é histórico e não substitui essa suíte.

Rechecagem para consolidação local: arquitetura 13 PASS; suíte completa 362 PASS/0 SKIP (61 PostgreSQL incluídos), executada sequencialmente antes do navegador no alvo E2E verificado `127.0.0.1:55435/fechou_e2e`; quatro E2E PASS; TypeScript, lint, build e worker-check PASS. O runner de integração versionado usa 55434; nesta execução a suíte foi iniciada com ambiente local explícito obtido da configuração E2E ignorada após a verificação de identidade. Não copiar URLs com senha para este documento. SHA de código testado equivalente a `0d2d214`; ajustes posteriores são documentais.

| Comando | Escopo | Tempo Esperado | Quando Rodar |
| :--- | :--- | :---: | :--- |
| **`npm run test:arch`** | Executa `src/__tests__/architecture/dec-024-architecture.test.ts` (`ARCH-001` a `ARCH-006`) | $< 1\text{s}$ | Antes e depois de **toda** tarefa agêntica (`Boot` e `Shutdown`). |
| **`npx vitest run`** | Executa as suítes unitárias, rotas e arquitetura; a integração em `tests/integration` usa `describe.skipIf` sem `RUN_POSTGRES_INTEGRATION=1`. | $\sim 3\text{s}$ | Ao concluir qualquer `Work Package`. |
| **`npm run test:integration`** | Executa os sete arquivos de integração (61 testes) na instância exclusiva `127.0.0.1:55434/fechou_waves`, após validar destino/container. Cria e apaga somente fixtures dos testes; CI usa `test:integration:ci`. Cobertura inclui persistência, Outbox, concorrência financeira/agenda, identidade, clientes e comunicação; não substitui E2E de todas as jornadas. | $\sim 5\text{s}$ | Ao alterar transações `Serializable` ou repositórios Prisma (roda automaticamente no GitHub Actions CI). |
| **`npx tsc --noEmit`** | Typecheck estrito de todo o repositório. | $\sim 3\text{s}$ | Obrigatório antes de todo Handoff. |

---

## 2. Testes Automatizados de Arquitetura (`ARCH-001` a `ARCH-006`)

Localizados em [`src/__tests__/architecture/dec-024-architecture.test.ts`](../src/__tests__/architecture/dec-024-architecture.test.ts), esses testes inspecionam o código-fonte estaticamente e funcionam como **guardrails executáveis**:

1. **`ARCH-001` — Pureza Estrita da Camada `domain/`:**
   - Verifica todos os arquivos em `src/modules/*/domain/**/*.ts` e `src/domain/**/*.ts`.
   - **Falha se:** Encontrar qualquer import de `@prisma/client`, `@/lib/db`, `@/shared/db`, `next/*`, `react` ou `../infrastructure/*` / `../application/*`.
2. **`ARCH-002` — Isolamento da Camada `application/` (Ports & UseCases):**
   - Verifica todos os arquivos em `src/modules/*/application/**/*.ts`.
   - **Falha se:** Encontrar import direto de `@/lib/db`, `@/shared/db` ou `../infrastructure/*` (toda persistência deve ocorrer via interfaces em `./ports/*`).
3. **`ARCH-003` — Encapsulamento entre os 6 Subdomínios (`src/modules/<subdominio>`):**
   - Verifica todos os arquivos em `src/modules/<modA>/**/*.ts`.
   - **Falha se:** `<modA>` importar diretamente arquivos internos de `<modB>/(domain|application|infrastructure)/*` sem passar pela fachada pública `@/modules/<modB>` (`index.ts`).
4. **`ARCH-004` — Route Handlers Finos e Catraca de Migração (`Ratchet Allowlist`):**
   - Verifica todos os arquivos `src/app/api/**/route.ts`.
   - **Falha se:** Uma rota fora da `LEGACY_ROUTES_PENDING_MIGRATION` importar `@/lib/db` ou `@/shared/db` diretamente.
   - **Catraca Anti-Regressão:** Se uma rota listada em `LEGACY_ROUTES_PENDING_MIGRATION` já foi migrada e não importa mais `db`, o teste **falha exigindo sua remoção da lista de legado** (garantindo que a dívida técnica só diminua).
5. **`ARCH-005` — Obrigatoriedade de `TransactionIsolationLevel.Serializable`:**
   - Verifica todos os arquivos que invocam `withSerializableRetry` ou `withSerializableTx`.
   - **Falha se:** O arquivo usar `withSerializableRetry` sem declarar `TransactionIsolationLevel.Serializable` (com três exceções atuais: fechamento, repasse e registro; o plano original de duas está pendente de reconciliação).
6. **`ARCH-006` — Proibição de `getSession()` Direto em Rotas Privadas (`DEC-014`):**
   - Verifica `src/app/api/**/route.ts` (exceto rotas de `/api/auth/*`).
   - **Falha se:** Uma rota privada chamar `getSession()` diretamente em vez de ler os headers injetados pelo Middleware (`x-salon-id`, `x-user-role`).

---

## 3. Pirâmide de Testes nas 4 Camadas (`DEC-024`)

| Nível | Alvo | Dependências Permitidas | Exemplos Obrigatórios |
| :--- | :--- | :--- | :--- |
| **1. Domínio (`domain/`)** | `ComissionEngine`, `DisponibilidadeEngine`, `RetentionPolicy`, `MessageEligibilityPolicy`, `ReguaComissaoPolicy` | Zero mocks, zero I/O (100% in-memory). | Modelos A/B/C, gorjeta 100%, ciclo médio de retorno de 2 meses, trava de cooldown de 15d e agendamento futuro. |
| **2. Aplicação (`application/use-cases/`)** | `FecharAtendimentoUseCase`, `CriarAgendamentoUseCase`, `ProcessarHookAgendamentoUseCase` | Fakes/Mocks tipados dos `Ports` (`I*Repository`, `IMessagingWebhookGateway`). | Ownership `DEC-021` (`403`), resiliência de falha no webhook (`EC-MSG-02`), bloqueio anti-IDOR (`BR-TEN-002`). |
| **3. Infraestrutura (`infrastructure/`)** | `Prisma*Repository` com `withSerializableTx` | Banco PostgreSQL real (Docker/CI). | Concorrência de duplo agendamento no mesmo slot e duplo saque de `SaldoProfissional` (`Promise.allSettled`). |
| **4. Adaptador HTTP (`src/app/api/**`)** | Route Handlers Finos + `middleware.ts` | Mock da fachada do módulo. | Validação de status HTTP (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`) e headers de tenant. |

## Evidência desta consolidação

Arquitetura: 12 PASS. Vitest: 355 PASS/3 SKIP (37 suítes PASS/1 SKIP). TypeScript, lint e build PASS. Os três casos PostgreSQL não foram executados. Os exemplos da pirâmide são cobertura desejada, não afirmação de suítes já existentes. Consulte [auditoria](archive/execution-2026-11-05/AUDIT-2026-10-19.md) e [estado](execution/STATE.md).

## PostgreSQL local disponível em 2026-10-19

Preparação, comandos e identidade estão em [Local-Database.md](Local-Database.md). As cinco migrations existentes foram aplicadas na instância exclusiva; os três testes de persistência passaram sem SKIP. Isso não comprova os testes futuros da REM-001E nem valida o Supabase remoto.


## Plano de validação pós-auditoria — 2026-10-20

O [plano mestre](archive/execution-2026-11-05/PLANO-IMPLEMENTACAO-POS-AUDITORIA.md) define IMP-01..12. Cada AC deve apontar para teste executado e resultado identificado pelo SHA; os IDs T-01..10/E2E-01..12 da spec temporal permanecem canônicos. O [harness proposto](archive/execution-2026-11-05/specs/10-E2E-E-EVIDENCIAS.md) usa banco exclusivo, login real e provedor somente local. Nenhuma dessas jornadas novas está aceita por estar especificada.

Rechecagem documental sobre a base de código `ab3fd16`: arquitetura 13 PASS; Node/jsdom 301 PASS com JWT de teste explícito; TypeScript PASS. A chamada direta sem JWT na auditoria anterior produziu dois erros em catálogo público; repetição com configuração correta passou. PostgreSQL/E2E não reexecutados nesta etapa; 362 PASS/61 PostgreSQL são resultados históricos da entrega/revisão anterior. Não usar mocks ou SKIP como prova de transação.

Ao implementar, ampliar o include de coverage para módulos/shared alterados, atualmente fora da seleção principal. Evidência de cobertura não substitui cenários de dinheiro, autorização, concorrência, recuperação e UX. Artefatos de navegador podem conter grants/cookies: retenção privada, sanitização e nenhum segredo no Git.

## IMP-10/11 — Harness local de navegador (2026-10-20)

O harness implementado está descrito em [IMP-10/11 — execução](archive/execution-2026-11-05/IMP-10-11-EXECUCAO-2026-10-20.md). `npm run test:e2e` valida o alvo E2E exclusivo, reaplica migrations versionadas idempotentemente, produz build standalone e executa Playwright Test com Chromium em `127.0.0.1:3101`. `npm run test:e2e:ui` abre o modo interativo. O navegador não reutiliza servidor existente.

Antes da primeira escrita, `npm run db:e2e:up` verifica a porta 55435 livre e cria somente o projeto Compose `fechou-e2e-20261020`; `npm run db:e2e:verify` confirma destino, labels, saúde e identidade da conexão; `npm run db:e2e:migrate` aplica migrations só em `fechou_e2e`. `.env.e2e.local` é gerado com segredo aleatório, está ignorado e nunca deve ser copiado para relatório. O runner força `127.0.0.1:55435`, banco/usuário `fechou_e2e`; recusa target diferente. O app usa porta 3101; 3100 e bancos 55432..55434 são externos a este harness.

`tests/e2e/auth-tenant.spec.ts` prova cadastro/login/logout de gestora, credencial inválida, isolamento de dois salões, papel profissional e feedback acessível em 360px/teclado/axe. Dois papéis e dados de tenant B são preparados por fixture SQL/Prisma, mas os logins são feitos na UI. Cada run cria slugs próprios e remove somente as próprias fixtures identificadas pelo `runId`; tentativas anteriores podem permanecer até revisão manual. Artefatos `playwright-report/` e `test-results/` são ignorados e podem conter sessão de teste; não publicar sem sanitização.

Resultado final desta fatia: 4 testes E2E PASS; Axe não encontrou violações críticas/sérias nas telas e estados testados. Não cobre Safari/iOS real, WCAG completa, outras jornadas, nem substitui T-01..10/E2E-01..12. `npx vitest run` com a chave local de setup: 301 PASS/61 SKIP; os 61 testes PostgreSQL foram skipados nesse gate e não são evidência E2E. As provas E2E usam o PostgreSQL 16.15 exclusivo. `npm audit --omit=dev` reporta 10 advisories de produção, entre eles Next 16.3.0 crítico; registrar antes de considerar integração ou publicação.
