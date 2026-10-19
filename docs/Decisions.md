---
title: Fechou - Decisions (ADRs)
type: decision-log
status: current
knowledge_kind: decision
project: Fechou
area: cross-cutting
created: 2026-07-21
updated: 2026-10-19
source_of_truth: true
tags: [fechou, decisions, adr, architecture]
---

# Decisions (Architecture Decision Records)

> **Objetivo deste documento:** Registrar de forma cronológica e auditável todas as decisões arquiteturais e técnicas do projeto **Fechou** (ADRs), preservando o histórico (`accepted`, `superseded`, `proposed`), o contexto que motivou cada escolha, as alternativas descartadas e suas consequências. Estado implementado no código, por si só, não aprova uma decisão pendente.

---

## Índice de Decisões

| ID | Decisão | Status | Data | Substituída por |
| :--- | :--- | :--- | :--- | :--- |
| [DEC-001](#dec-001--escopo-inicial-agenda-comissionamento-e-fluxo-de-caixa) | Escopo inicial: agenda, comissionamento e fluxo de caixa | accepted | 2026-07-21 | - |
| [DEC-002](#dec-002--motor-de-comissionamento-como-funcao-pura) | Motor de comissionamento como função pura | accepted | 2026-07-21 | - |
| [DEC-003](#dec-003--monolito-nextjs-com-api-routes) | Monolito Next.js com API Routes | accepted | 2026-07-21 | - |
| [DEC-004](#dec-004--camadas-de-aplicacao-e-infraestrutura-para-todo-o-sistema) | Camadas de aplicação e infraestrutura globais | superseded | 2026-07-21 | DEC-017, [DEC-024](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio) |
| [DEC-005](#dec-005--sqlite-como-banco-do-mvp) | SQLite como banco do MVP | superseded | 2026-07-21 | [DEC-018](#dec-018--postgresql-via-prisma-supabase-apenas-como-hospedagem-possivel) |
| [DEC-006](#dec-006--autenticacao-jwt-propria-via-middleware) | Autenticação JWT própria via middleware | accepted | 2026-07-21 | - |
| [DEC-007](#dec-007--regras-de-comissao-parametrizadas) | Regras de comissão parametrizadas | accepted | 2026-07-21 | - |
| [DEC-008](#dec-008--acesso-exclusivo-da-gestora) | Acesso exclusivo da gestora | superseded | 2026-07-21 | [DEC-019](#dec-019--portal-profissional-autenticado-e-consultivo), [DEC-021](#dec-021--autonomia-operacional-e-financeira-do-portal-profissional) |
| [DEC-009](#dec-009--agendamento-publico-sem-conta-de-cliente) | Agendamento público sem conta de cliente | accepted | 2026-07-21 | - |
| [DEC-010](#dec-010--soft-delete-por-ativo) | Soft delete por `ativo` | accepted | 2026-07-21 | - |
| [DEC-011](#dec-011--beneficiarios-de-comissao-dinamicos) | Beneficiários de comissão dinâmicos | accepted | 2026-07-21 | - |
| [DEC-012](#dec-012--build-standalone-com-caddy) | Build standalone com Caddy | accepted | 2026-07-21 | - |
| [DEC-013](#dec-013--testes-proporcionais-ao-risco-financeiro) | Testes proporcionais ao risco financeiro | accepted | 2026-07-21 | - |
| [DEC-014](#dec-014--claims-de-sessao-injetadas-em-headers-internos) | Claims de sessão injetadas em headers internos | accepted | 2026-07-21 | - |
| [DEC-015](#dec-015--schema-de-pagamentos-1n-fluxo-inicialmente-unitario) | Schema de pagamentos 1:N, fluxo inicialmente unitário | accepted | 2026-07-21 | - |
| [DEC-016](#dec-016--reserva-atomica-e-convencao-de-horario-civil) | Reserva atômica e convenção de horário civil | accepted | 2026-07-21 | - |
| [DEC-017](#dec-017--complexidade-arquitetural-proporcional-ao-risco) | Complexidade arquitetural proporcional ao risco (rotas diretas) | superseded | 2026-07-21 | [DEC-024](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio) |
| [DEC-018](#dec-018--postgresql-via-prisma-supabase-apenas-como-hospedagem-possivel) | PostgreSQL via Prisma; Supabase apenas como hospedagem possível | accepted | 2026-07-21 | - |
| [DEC-019](#dec-019--portal-profissional-autenticado-e-consultivo) | Portal profissional autenticado e consultivo | superseded | 2026-07-21 | [DEC-021](#dec-021--autonomia-operacional-e-financeira-do-portal-profissional) |
| [DEC-020](#dec-020--visao-centrada-na-operacao-financeira-rastreavel) | Visão centrada na operação financeira rastreável | proposed | 2026-07-21 | - |
| [DEC-021](#dec-021--autonomia-operacional-e-financeira-do-portal-profissional) | Autonomia operacional e financeira do portal profissional | accepted | 2026-07-28 | - |
| [DEC-022](#dec-022--estrutura-e-parametros-do-link-de-agendamentos-master-vs-profissional) | Estrutura e parâmetros do Link de Agendamentos (Master vs. Profissional) | accepted | 2026-07-28 | - |
| [DEC-023](#dec-023--onboarding-de-profissional-via-convite-com-criacao-de-senha-propria) | Onboarding de Profissional via Convite com Criação de Senha Própria | accepted | 2026-07-28 | - |
| [DEC-024](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio) | Arquitetura de Monolito Modular com Camadas Clean/Hexagonal por Subdomínio | accepted | 2026-10-19 | - |

> **Nota sobre decisões de governança de release no Vault:** As decisões de prontidão operacional ([`Fechou - DEC-001`](file:///Users/thyago/Documents/Brain/wiki/decisions/Fechou%20-%20DEC-001%20-%20PASS%20local%20n%C3%A3o%20equivale%20a%20prontid%C3%A3o%20produtiva.md) — *PASS local não equivale a prontidão produtiva* e [`Fechou - DEC-002`](file:///Users/thyago/Documents/Brain/wiki/decisions/Fechou%20-%20DEC-002%20-%20Gates%20obrigat%C3%B3rios%20antes%20de%20go-live.md) — *Gates obrigatórios antes de go-live*) estão registradas no catálogo do Vault e permanecem plenamente vigentes.

---

## Registros Detalhados

### DEC-001 — Escopo inicial: agenda, comissionamento e fluxo de caixa
- **Status:** accepted (histórico)
- **Decisão:** Concentrar o MVP no ciclo entre agendamento, fechamento, comissões, ledger, saldo e repasse, mantendo estoque, marketing, folha e contabilidade fora do core inicial.
- **Consequências:** Foco em uma dor financeira específica; capacidades adjacentes exigem evidência e priorização própria.

### DEC-002 — Motor de comissionamento como função pura
- **Status:** accepted
- **Decisão:** Manter o cálculo de comissões separado de HTTP e persistência, com entradas explícitas e testes unitários ([`ComissionEngine.ts`](../src/domain/comissao/ComissionEngine.ts)).
- **Consequências:** Cálculo reproduzível e testável sem banco; o caso de uso de fechamento continua responsável por validar e persistir os efeitos.

### DEC-003 — Monolito Next.js com API Routes
- **Status:** accepted
- **Decisão:** Operar interface e backend no mesmo aplicativo Next.js (App Router).
- **Consequências:** Deploy e desenvolvimento unificados; a organização interna segue o padrão de Monolito Modular definido na [`DEC-024`](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio).

### DEC-004 — Camadas de aplicação e infraestrutura para todo o sistema
- **Status:** superseded por `DEC-017` e [`DEC-024`](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio)
- **Decisão histórica:** Estruturar domínio, casos de uso, portas e repositórios em pastas horizontais globais (`src/application`, `src/infrastructure`).
- **Motivo da superação:** A implementação inicial criou um `FecharAtendimentoUseCase` paralelo que não era chamado pela rota HTTP real e abstraía operações por tabela individual sem preservar a transação atômica do Prisma. A [`DEC-024`](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio) reintroduz `domain`, `application` e `infrastructure` **dentro de cada módulo de negócio**, com repositórios orientados a agregados transacionais e proibição de caminhos paralelos.

### DEC-005 — SQLite como banco do MVP
- **Status:** superseded por [`DEC-018`](#dec-018--postgresql-via-prisma-supabase-apenas-como-hospedagem-possivel)
- **Decisão histórica:** Usar SQLite para reduzir custo operacional no início.
- **Motivo da superação:** O datasource ativo é PostgreSQL via `DATABASE_URL` e `DIRECT_URL`.

### DEC-006 — Autenticação JWT própria via middleware
- **Status:** accepted
- **Decisão:** Usar sessão JWT HMAC-SHA256 em cookie HTTP-only (`fechou-session`), validada na fronteira pelo [`src/middleware.ts`](../src/middleware.ts).
- **Consequências:** Autenticação permanece interna ao app; rotação, revogação e recuperação de conta exigem evolução explícita.

### DEC-007 — Regras de comissão parametrizadas
- **Status:** accepted
- **Decisão:** Preços, percentuais e modos de comissão são configuração de negócio; o motor não deve depender de valores globais fixos.
- **Consequências:** Flexibilidade por salão; qualquer taxa operacional futura deve ser parametrizada por tenant, não hardcoded.

### DEC-008 — Acesso exclusivo da gestora
- **Status:** superseded por `DEC-019` e [`DEC-021`](#dec-021--autonomia-operacional-e-financeira-do-portal-profissional)
- **Decisão histórica:** Manter um único perfil administrativo e adiar login profissional.
- **Motivo da superação:** O papel `profissional` possui credencial vinculada, portal dedicado e autonomia operacional escopada.

### DEC-009 — Agendamento público sem conta de cliente
- **Status:** accepted
- **Decisão:** Solicitar nome e telefone/WhatsApp no fluxo público, reutilizando ou criando cliente no salão sem exigir conta, senha ou e-mail.
- **Consequências:** Menor fricção na reserva pública; identidade do cliente baseia-se no par `(salonId, telefone)`.

### DEC-010 — Soft delete por `ativo`
- **Status:** accepted
- **Decisão:** Inativar profissionais, serviços, adicionais e clientes por `ativo = false`, preservando referências históricas em agendamentos, comissões e ledger.
- **Consequências:** Histórico permanece íntegro; queries operacionais e validações de vínculo devem filtrar `ativo: true` por padrão.

### DEC-011 — Beneficiários de comissão dinâmicos
- **Status:** accepted
- **Decisão:** Persistir beneficiários em linhas (`ComissaoBeneficiario`) com `tipo`, `valor` e `profissionalId` opcional, em vez de colunas fixas por fatia.
- **Consequências:** Suporta quantidade variável de beneficiários; consistência da distribuição depende do motor de domínio e dos testes.

### DEC-012 — Build standalone com Caddy
- **Status:** accepted
- **Decisão:** Gerar `output: "standalone"` no Next.js e manter [`Caddyfile`](../Caddyfile) como reverse proxy do modelo de deploy.
- **Consequências:** Operação enxuta em VPS/container; CI/CD, backup/restore e rollback seguem governança de [`DEVSECOPS.md`](../DEVSECOPS.md).

### DEC-013 — Testes proporcionais ao risco financeiro
- **Status:** accepted
- **Decisão:** Concentrar cobertura mais profunda no motor financeiro, fechamento, repasse, concorrência de agenda e fronteiras multi-tenant.
- **Consequências:** Direciona esforço de testes unitários para `domain/` e `application/` e testes integrados PostgreSQL para `infrastructure/`.

### DEC-014 — Claims de sessão injetadas em headers internos
- **Status:** accepted
- **Decisão:** O middleware valida a sessão, remove headers internos fornecidos pelo cliente e injeta claims verificadas (`x-salon-id`, `x-user-id`, `x-user-email`, `x-user-role` e `x-profissional-id`).
- **Consequências:** Route Handlers consomem contexto sincronamente sem redecodificar cookies; a allowlist central passa a ser fronteira crítica de segurança.

### DEC-015 — Schema de pagamentos 1:N, fluxo inicialmente unitário
- **Status:** accepted
- **Decisão:** Permitir N pagamentos por agendamento no schema (`Pagamento`), enquanto o fechamento atual cria um único registro por atendimento.
- **Consequências:** Pagamentos mistos (split de pagamento) continuam não implementados e não devem ser inferidos da cardinalidade do schema.

### DEC-016 — Reserva atômica e convenção de horário civil
- **Status:** accepted
- **Decisão:** Validar conflito de horário dentro de transação `Serializable` e representar o horário de parede do salão em componentes UTC ([`src/lib/agenda-time.ts`](../src/lib/agenda-time.ts)), usando intervalos diários coerentes em todo o sistema.
- **Consequências:** Elimina deslocamento de fuso entre servidor e cliente; todas as rotas (incluindo relatórios e histórico) devem formatar datas com `timeZone: 'UTC'`.

### DEC-017 — Complexidade arquitetural proporcional ao risco
- **Status:** superseded por [`DEC-024`](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio)
- **Decisão histórica:** Eliminar `src/application` e `src/infrastructure` globais e aceitar implementação direta de regras e chamadas Prisma dentro dos Route Handlers (`src/app/api/**/route.ts`).
- **Motivo da superação:** A concentração de lógica diretamente nos 39 Route Handlers gerou duplicação de rotas inteiras (ex.: bloqueio de agenda, convite de profissional, catálogo público), omissão de `IsolationLevel.Serializable` em rotas financeiras e de reagendamento, inconsistência de filtros `salonId`/`ativo: true` e alto custo de contexto para agentes de IA. O princípio de proporcionalidade ao risco foi preservado e estruturado dentro do Monolito Modular na [`DEC-024`](#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio).

### DEC-018 — PostgreSQL via Prisma; Supabase apenas como hospedagem possível
- **Status:** accepted
- **Decisão:** Usar datasource `postgresql` no Prisma com `DATABASE_URL` e `DIRECT_URL`, persistindo valores monetários em centavos (`Int`) e percentuais em basis points (`Int`).
- **Consequências:** Supabase Auth, Storage, Realtime e RLS não fazem parte da arquitetura ativa.

### DEC-019 — Portal profissional autenticado e consultivo
- **Status:** superseded por [`DEC-021`](#dec-021--autonomia-operacional-e-financeira-do-portal-profissional)
- **Decisão histórica:** Oferecer ao papel `profissional` uma superfície exclusivamente de leitura (`/profissional`).
- **Motivo da superação:** Ampliado pela `DEC-021` para incluir autonomia operacional e financeira restrita aos próprios atendimentos e agenda da profissional.

### DEC-020 — Visão centrada na operação financeira rastreável
- **Status:** proposed
- **Proposta:** Adotar como visão de produto: *"Transformar cada atendimento em uma operação financeira rastreável, conectando agenda, execução, recebimento, comissão e repasse."*
- **Critério para decisão:** Permanece como proposta estratégica de produto em [`Fechou - Product-Vision-Proposal.md`](product/reference/Product-Vision-Proposal-source.md).

### DEC-021 — Autonomia operacional e financeira do portal profissional
- **Status:** accepted (2026-07-28)
- **Decisão:** O papel `profissional` deixa de ser puramente consultivo e recebe permissões de mutação estritamente limitadas ao seu próprio `profissionalId` e `salonId`:
  1. Fechar comanda e registrar cobrança dos atendimentos executados por ela (`POST /api/atendimentos/fechar`).
  2. Cancelar agendamentos de sua própria agenda (`PUT /api/agenda/cancelar`).
  3. Cadastrar bloqueios de horário na sua própria agenda (`POST /api/profissional/bloqueio` / `POST /api/agenda/bloqueio`).
- **Consequências:** Reduz dependência operacional da gestora; exige validação combinada de `salonId` + `profissionalId` nos casos de uso de fechamento, cancelamento e bloqueio.

### DEC-022 — Estrutura e parâmetros do Link de Agendamentos (Master vs. Profissional)
- **Status:** accepted (2026-07-28)
- **Decisão:** O agendamento público suporta duas portas de entrada sobre o fluxo público do salão:
  1. **Link Master do Salão** (`/[slug]/agendar`): exibe os serviços e permite escolher profissional.
  2. **Link Pessoal da Profissional** (`/[slug]/agendar?profissional=[id]`): destaca a profissional selecionada e calcula disponibilidade dedicada considerando serviço + adicionais + agendamentos e bloqueios pessoais.
- **Consequências:** Permite divulgação individual pelas profissionais; o botão de cópia no Portal Profissional deve apontar para `/[slug]/agendar?profissional=[id]`.

### DEC-023 — Onboarding de Profissional via Convite com Criação de Senha Própria
- **Status:** accepted (2026-07-28)
- **Decisão:** A gestora cadastra a profissional e gera um link de convite temporário (`POST /api/profissionais/convite`). A profissional acessa `/aceitar-convite?token=...` e define sua própria senha (`POST /api/auth/aceitar-convite`).
- **Consequências:** Garante privacidade de credenciais; a criação direta de senha pela gestora (`criar-acesso` com senha) é legada e deve ser substituída na UI pelo fluxo de convite.

### DEC-024 — Arquitetura de Monolito Modular com Camadas Clean/Hexagonal por Subdomínio
- **Status:** accepted (2026-10-19)
- **Substitui:** `DEC-004` e `DEC-017`
- **Contexto:** O desenvolvimento agêntico sobre 39 Route Handlers (`src/app/api/**/route.ts`) contendo validação HTTP, regras de domínio e transações Prisma misturadas levou a:
  1. Duplicação de lógica entre rotas (ex.: duas rotas de bloqueio, duas rotas de convite, duas rotas de catálogo público, múltiplas leituras de agenda com cálculos divergentes).
  2. Módulos de domínio ignorados ou mortos (`src/lib/calcFatias.ts` sem uso em produção; funções de `calcDisponibilidade.ts` reimplementadas inline nas rotas).
  3. Falhas em requisitos não funcionais críticos: omissão de `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` em `fechar` e `saldos/pagar`, ausência de transação em `reagendar` e `bloqueio`, e vulnerabilidade cross-tenant (IDOR) ao vincular `adicionalId` em `servicos/upsell`.
- **Alternativas Avaliadas:**
  1. *Manter Monolito Simples / Transaction Script nas Rotas (`DEC-017`):* Descartada por não oferecer barreiras contra duplicação e omissão de filtros multi-tenant/transacionais no trabalho com agentes.
  2. *Arquitetura em Camadas Horizontais Globais (`src/services`, `src/repositories`):* Descartada porque pastas técnicas globais misturam contextos de negócio distintos e aumentam o contexto necessário por tarefa.
  3. *Monolito Modular com Camadas Clean/Hexagonal por Subdomínio (Escolhida):* Particionar `src/modules/` por contexto de negócio (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`) e aplicar internamente `domain/`, `application/` (`ports/` + `use-cases/`) e `infrastructure/` (`Prisma*Repository`).
- **Decisão:**
  1. **Decomposição Vertical em 6 Módulos (`src/modules/` — complementada pela `DEC-025`):**
     - `identidade`: autenticação, sessão vs. convite, RBAC (`authz`), configurações do salão e onboarding.
     - `catalogo`: profissionais, serviços, adicionais (`upsells`) e réguas de comissão.
     - `clientes`: gestão de clientes, identificação/reuso por telefone, histórico e motor de retenção inteligente (`RetentionPolicy`).
     - `agenda`: disponibilidade, horário civil, reserva interna/pública, reagendamento, cancelamento, `no-show`, bloqueios e emissão de hooks de agendamento.
     - `financeiro`: `ComissionEngine` (fonte única de cálculo sobre valor bruto), `GorjetaPolicy` (`100%` executora), fechamento de atendimento, pagamentos, `Ledger`, `SaldoProfissional`, repasse e visões Dia/Mês.
     - `comunicacao`: processamento dos 4 hooks da agenda, disparo de reativação e campanhas promocionais, trava anti-spam (`MessageEligibilityPolicy`), Outbox (`MensagemDisparo`) e `HttpWebhookMessagingGateway` + fallback `wa.me`.
  2. **Infraestrutura Compartilhada (`src/shared/`):** Contém apenas recursos técnicos transversais (`db`, `serializable-retry`, `civil-time`, `events`, `errors`, `http`).
  3. **Três Camadas Internas por Módulo:**
     - `domain/`: Lógica e tipos 100% puros (zero dependência de Prisma ou Next.js).
     - `application/`: `ports/` (contratos orientados a operações de agregado exigindo `salonId`) e `use-cases/` (orquestração de negócio testável em isolamento).
     - `infrastructure/`: Implementações `Prisma*Repository` e `HttpWebhookMessagingGateway` que centralizam queries/integrações, aplicam `salonId` e `ativo: true` por contrato e encapsulam `withSerializableRetry` + `TransactionIsolationLevel.Serializable`.
  4. **Route Handlers Finos (`src/app/api/**/route.ts`):** Atuam apenas como adaptadores HTTP (leem headers de sessão, validam entrada, chamam a API pública `src/modules/<modulo>/index.ts` e retornam `NextResponse`). É proibido importar o cliente Prisma diretamente em `src/app/api/**` (`ARCH-004`).
- **Consequências:**
  - Elimina duplicação entre rotas da gestora, do portal profissional e públicas.
  - Garante isolamento multi-tenant (`salonId`) e transações `Serializable` por construção nos repositórios de cada módulo.
  - Verificada automaticamente pela suíte `npm run test:arch` (`ARCH-001` a `ARCH-006`).

### DEC-025 — CRM Ativo, Hooks de Comunicação e Regras de Gorjeta e Taxa Bruta
- **Status:** accepted (2026-10-19)
- **Consolida:** `DEC-020`
- **Decisão:**
  1. **Visão de 3 Pilares e 6º Subdomínio (`comunicacao`):** Expande o produto com CRM Ativo, 4 hooks transacionais da agenda (`agendamento.criado`, `agendamento.lembrete`, `agendamento.alterado`, `atendimento.concluido`), campanhas promocionais e fila de reativação de clientes sumidas.
  2. **Ciclo de Retorno Inteligente (`RetentionPolicy`):** Usa a média histórica de intervalos da cliente quando houver $\ge 2$ visitas `'finalizado'` (clamp 7..180 dias) ou o prazo padrão configurável do salão (`60 dias` / 2 meses).
  3. **Trava Anti-Spam (`BR-CRM-004`):** Bloqueia disparos de reativação ou promoção se a cliente tiver agendamento futuro `'agendado'`, tiver recebido mensagem promocional/reativação nos últimos `15 dias` (*cooldown*) ou estiver marcada com `optOutComunicacao = true`.
  4. **Comissão sobre Valor Bruto (`BR-COM-012`):** Comissões são calculadas sobre o valor bruto do serviço, sem desconto de taxa de maquininha no MVP (`src/lib/calcFatias.ts` depreciado e removido).
  5. **Gorjeta 100% da Executora (`BR-FIN-004`):** `100%` de `valorGorjeta` vai para `SaldoProfissional.saldoAPagar` da profissional executora principal.

---

## Princípios Derivados Vigentes

1. **Fronteira modular explícita (`DEC-024` / `DEC-025`):** Código de negócio vive nos 6 módulos de `src/modules/<subdominio>/`, protegido por `npm run test:arch`.
2. **Isolamento multi-tenant e transacional por contrato:** Repositórios em `infrastructure/` exigem `salonId` obrigatório e aplicam `TransactionIsolationLevel.Serializable` em mutações concorrentes.
3. **Fonte única por regra de domínio:** `ComissionEngine` é a única fonte de cálculo financeiro; `DisponibilidadeEngine` é a única fonte de cálculo de slots; `RetentionPolicy` e `MessageEligibilityPolicy` governam a elegibilidade de CRM.
4. **Resiliência de mensageria (`RNF-REL-001`):** Falhas externas em Webhooks de comunicação são registradas na Outbox (`MensagemDisparo`), mas nunca revertem agendamentos ou fechamentos de comanda.
