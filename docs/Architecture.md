---
title: Fechou - Architecture
type: explanation
status: current
knowledge_kind: fact
project: Fechou
area: architecture
created: 2026-07-21
updated: 2026-10-26
source_of_truth: codebase
tags: [fechou, architecture, c4, modular-monolith]
---

# Architecture

> **Atualização pós-waves (2026-10-20):** A seção As-Is abaixo é o retrato de 2026-10-19 anterior ao trabalho autorizado. Após REM-001E e WP-002..WP-006, os seis módulos estão implementados; `DomainEventOutbox` e recibos persistem junto ao negócio, enquanto consumo/envio ocorre depois do commit. Consulte [`STATE.md`](execution/STATE.md) para provas e limites atuais.

## Limite do aceite arquitetural e acabamento

Em 2026-10-27 (`ARC-00..05`), o acabamento dos contratos, fronteiras e orquestração transacional concluiu a extração dos seis módulos (`financeiro`, `agenda`, `identidade`, `catalogo`, `clientes`, `comunicacao`):
- Ports explícitos sem `any`, Prisma ou transporte HTTP (`FinanceiroTx`, `AgendaTx`, `RegistrationTx`/`IdentityTx`, `CatalogoTx`, `ClienteTx`, `ComunicacaoTx`).
- Orquestração de comandos, seleção de réguas/cálculos (`ComissionEngine`, `applyTipAndAssistant`), disponibilidade/estado (`DisponibilidadeEngine`, `AgendamentoStatusMachine`), preparação de catálogo (`CatalogPolicy`), retenção (`RetentionPolicy`) e planejamento/elegibilidade de comunicação (`MessagePolicy`) residem na camada `application/` + `domain/`.
- Os adaptadores `infrastructure/` executam exclusivamente queries escopadas por `salonId`, writes condicionais, locks SQL/leases/fencing (`FOR UPDATE SKIP LOCKED`), codecs de recibo e o runner transacional `PrismaOperationRunner` (`IDurableOperation<Tx>` / `IUnitOfWork<Tx>`).
- As sentinelas AST (`ARCH-001..007` em `src/__tests__/architecture/dec-024-architecture.test.ts`) bloqueiam regressões de fronteira, `any`/HTTP nos ports, reexport de infraestrutura nas fachadas e importação de motores de decisão nos adaptadores.

A suíte estática e a conclusão arquitetural (`ARC-00..05`) não substituem os aceites de produto nem declaram piloto/produção prontos: decisões de produto abertas (`D-01..D-04`), decomposição completa de apresentação (`UI-01..07`) e gates operacionais continuam regidos pelo plano mestre.

`src/app` continua sendo o roteamento/UI do Next e `components` continua sendo apresentação. Re-exports antigos em `lib`/`domain` são compatibilidade enquanto existirem consumidores; não representam duas implementações independentes. O [plano pós-auditoria](archive/execution-2026-11-05/PLANO-IMPLEMENTACAO-POS-AUDITORIA.md) organiza os próximos ajustes. Integração local na main é consolidação de versão, não publicação nem conclusão das melhorias.

## Estado executável pós-waves

- Route Handlers delegam às fachadas dos seis módulos; allowlists ARCH-004/005 estão vazias e `health` permanece infraestrutura.
- `src/shared/events/transactional-outbox.ts` vincula comando autenticado, resultado obrigatório e eventos à mesma transação `Serializable`. A Outbox é genérica e durável. `comunicacao` valida elegibilidade/validade e cria mensagens separadas depois do commit.
- Tráfego externo não ocorre dentro da transação de negócio. O gateway padrão permanece desabilitado; worker autenticado é acionável manualmente e ainda depende de configuração operacional para execução recorrente.
- A prova de isolamento e concorrência foi comportamental no PostgreSQL descartável, além de testes estáticos; não houve teste em produção ou staging.

> **Objetivo deste documento:** Descrever a arquitetura técnica do sistema **Fechou** em níveis C4, documentando de forma transparente tanto o **estado atual implementado no código (As-Is em 2026-10-19)** quanto o **padrão organizacional aprovado na [`DEC-024`](Decisions.md#dec-024--arquitetura-de-monolito-modular-com-camadas-cleanhexagonal-por-subdominio) (To-Be: Monolito Modular com Clean/Hexagonal por Subdomínio)**, além das fronteiras de segurança, persistência e riscos técnicos mapeados.
>
> *Leituras complementares:* Regras funcionais em [`Fechou - Business-Rules.md`](product/Business-Rules.md), contratos HTTP em [`API.md`](API.md), padrões de código em [`Technical-Guidelines.md`](Technical-Guidelines.md) e cobertura de testes em [`Testing.md`](Testing.md).

---

## 1. Visão Geral do Sistema

O **Fechou** é um monolito web construído com **Next.js 16 (App Router)**, **React 19**, **TypeScript 5** e **Prisma 6** sobre **PostgreSQL**. Páginas web e Route Handlers executam no mesmo processo Node/Bun (`output: "standalone"`), com proxy reverso via **Caddy**.

O banco de dados utiliza tipos inteiros para dinheiro (**centavos**) e percentuais (**basis points**, onde `100% = 10000`), convertidos de forma transparente para reais/percentuais na aplicação através de uma Client Extension do Prisma em [`src/lib/db.ts`](../src/lib/db.ts).

---

## 2. Modelo C4

### Nível 1: Contexto do Sistema

| Ator ou Sistema Externo | Relação com o Fechou |
| :--- | :--- |
| **Gestora (`gestor`)** | Administra o salão autenticado: agenda geral, cadastros (profissionais, serviços, adicionais, réguas), clientes, configurações, fechamento de comandas, saldos e repasses. |
| **Profissional (`profissional`)** | Acessa o portal autenticado (`/profissional`) para consultar agenda própria, saldo e serviços executados, além de fechar suas comandas, cancelar agendamentos próprios e bloquear horários (`DEC-021`). |
| **Cliente Público** | Acessa o link público do salão (`/[slug]/agendar`) ou o link dedicado da profissional (`/[slug]/agendar?profissional=[id]`, `DEC-022`) para reservar horários sem criar conta (`DEC-009`). |
| **PostgreSQL** | Armazena de forma relacional e transacional todos os tenants (`Salon`), usuários, catálogo, agenda e trilha financeira (`Pagamento`, `Comissao`, `Ledger`, `SaldoProfissional`). |

> Não há dependência ativa de SDK do Supabase, Supabase Auth, Storage, Realtime, Edge Functions ou Row-Level Security (RLS) no banco.

### Nível 2: Containers

| Container | Responsabilidade | Tecnologia |
| :--- | :--- | :--- |
| **Reverse Proxy** | Terminação HTTP/TLS e encaminhamento de cabeçalhos de origem (`X-Forwarded-*`). | Caddy ([`Caddyfile`](../Caddyfile)) |
| **Aplicação Web & API** | Renderizar as 3 superfícies (Gestora, Profissional, Público), aplicar autenticação/RBAC no middleware e executar os módulos de negócio. | Next.js 16 App Router, React 19, TypeScript |
| **Banco Relacional** | Persistência multi-tenant, constraints de integridade financeira e transações `Serializable`. | PostgreSQL 16 + Prisma 6 |

---

## 3. Padrão Organizacional: Estado Atual (As-Is) vs. Arquitetura Alvo (`DEC-024`)

### 3.1. Estado integrado em 2026-10-19

A fundação `src/shared/` foi implementada em `5e8ef2f`, com ajustes em `a18b0c4`. `src/lib/{db,prisma-retry,agenda-time}.ts` re-exportam os utilitários compartilhados. O contexto tenant, erros e eventos também estão em shared.

O motor financeiro continua em `src/domain/comissao/ComissionEngine.ts`; ainda não existe `src/modules/`. Há 38 Route Handlers, dos quais 36 constam na allowlist de import direto do banco. As rotas `/api` e `/api/debug` foram removidas.

O mapper usa `{ erro, code }`, e convites e sessões têm verificadores distintos. O barramento continua em memória; Outbox não está implementada. Veja [Current-State.md](Current-State.md) para inventário e [STATE.md](execution/STATE.md) para retomada e limites dos testes.

### 3.2. Arquitetura Alvo Aprovada (`DEC-024` & `DEC-025`: Monolito Modular + Clean/Hexagonal por Subdomínio)
Para eliminar a duplicação de lógica entre rotas, blindar multi-tenancy/transações e suportar o motor de CRM Ativo e Hooks de Mensagem, as decisões [`DEC-024`](adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md) e [`DEC-025`](adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md) definem a organização do código em **6 Módulos de Domínio (`src/modules/`)** + **Infraestrutura Compartilhada (`src/shared/`)**:

```mermaid
flowchart TB
    subgraph Web["Camada Web (src/app/)"]
        UI["Páginas & Componentes UI"]
        API["Route Handlers Finos (src/app/api/**/route.ts)"]
    end

    subgraph Modules["6 Módulos de Domínio (src/modules/)"]
        direction LR
        M1["identidade\n(domain / app / infra)"]
        M2["catalogo\n(domain / app / infra)"]
        M3["clientes\n(domain / app / infra)"]
        M4["agenda\n(domain / app / infra)"]
        M5["financeiro\n(domain / app / infra)"]
        M6["comunicacao\n(domain / app / infra)"]
    end

    subgraph Shared["Infraestrutura Transversal (src/shared/)"]
        DB["db/client.ts & with-serializable-tx.ts"]
        HTTP["http/tenant-context.ts & error-mapper.ts"]
        TIME["civil-time/agenda-time.ts"]
        EVT["events/domain-events.ts"]
    end

    UI --> API
    API -->|Chama apenas index.ts| Modules
    M4 & M5 -.->|Eventos de Domínio| M6
    M1 & M2 & M3 & M4 & M5 & M6 -->|Apenas camada infra acessa db| Shared
```

#### Mapa dos 6 Módulos e Suas Responsabilidades

| Módulo (`src/modules/*`) | Classificação DDD | `domain/` (Puro) | `application/` (`ports/` + `use-cases/`) | `infrastructure/` (`Prisma*Repository`) | Tabelas sob Ownership de Escrita |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`identidade`** | Generic | Regras de `authz` (allowlist), políticas de token (`session` vs `invite`). | Registro de salão, login, emissão/aceite de convite (`DEC-023`), configurações do salão, status de onboarding. | `JoseTokenService` (`jose`/`bcrypt`), `PrismaIdentidadeRepository`. | `Salon`, `Usuario` |
| **`catalogo`** | Supporting | Validador de réguas (`A+B+C=100%`), regras de vínculo (`comissionada` vs `sublocada`). | CRUD de profissionais, serviços, adicionais, réguas, vínculo de `upsell` e consulta de catálogo público. | `PrismaCatalogoRepository` (exige `salonId` e valida propriedade cruzada em `ServicoAdicional`). | `Profissional`, `Servico`, `Adicional`, `ServicoAdicional`, `ReguaComissao`, `ReguaComissaoAdicional` |
| **`clientes`** | **Core (CRM)** | `RetentionPolicy` (ciclo médio $\ge 2$ visitas ou fallback 60 dias e travas `BR-CRM-004`). | Listagem/criação, reuso por `(salonId, telefone)`, histórico e fila diária de reativação (`DEC-025`). | `PrismaClientesRepository`. | `Cliente` |
| **`agenda`** | **Core** | `DisponibilidadeEngine` (slots e sobreposição), `AgendamentoStatusMachine`. | Cálculo de disponibilidade, reserva interna/pública, reagendamento, cancelamento (`DEC-021`), `no-show`, bloqueio e emissão de hooks. | `PrismaAgendaRepository` (transações `Serializable` em criação, reagendamento e bloqueio). | `Agendamento`, `AgendamentoAdicional` |
| **`financeiro`** | **Core** | `ComissionEngine` (valor bruto — `BR-COM-012`), `GorjetaPolicy` (`100%` executora — `BR-FIN-004`). | Fechamento de atendimento (`DEC-021`), repasse de saldo profissional, resumo Dia/Mês e histórico financeiro. | `PrismaFinanceiroRepository` (escrita atômica `Serializable` de `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger` e `SaldoProfissional`). | `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger`, `SaldoProfissional` |
| **`comunicacao`** | **Core (Engajamento)** | `MessageEligibilityPolicy` (cooldown 15d, agendamento futuro, opt-out), `MessageTemplateRenderer`, `WhatsAppLinkBuilder`. | Processamento dos 4 hooks da agenda, disparo de reativação, campanhas promocionais e mensagens diretas. | `PrismaComunicacaoRepository`, `HttpWebhookMessagingGateway` (best-effort `RNF-REL-001`). | `MensagemDisparo`, `CampanhaComunicacao` |

---

## 4. Autenticação, Autorização e Multi-Tenancy

1. **Sessão JWT (`fechou-session`):** Token HS256 HTTP-only com validade de 7 dias contendo `userId`, `salonId`, `email`, `role` (`gestor` | `profissional`) e `profissionalId` (obrigatório quando `role === 'profissional'`).
2. **Allowlist Fechada (`src/middleware.ts` + `src/lib/authz.ts`):**
   - Caminhos não listados retornam `deny` (`403` em `/api/*` ou redirect para a home do papel).
   - O middleware remove qualquer header `x-salon-id`, `x-user-id`, `x-user-email`, `x-user-role`, `x-profissional-id` enviado pelo cliente e os reinjeta exclusivamente a partir do JWT verificado (`DEC-014`).
3. **Isolamento de Tenant (`Salon`):**
   - `Salon` é a raiz de tenancy. Toda operação autenticada deve filtrar explicitamente por `salonId` (e por `profissionalId` nas rotas/ações de escopo individual da profissional).

```text
Browser
  -> src/middleware.ts (verifica método + caminho em authz.ts + cookie JWT)
     -> Rota pública: remove headers internos e encaminha
     -> Rota protegida: valida JWT e Role -> injeta headers x-salon-id, x-user-role, x-profissional-id
  -> Route Handler Fino (src/app/api/**/route.ts)
     -> Extrai AuthContext dos headers
     -> Chama Use Case público do módulo (src/modules/<modulo>/index.ts)
        -> Use Case executa regra pura em domain/
        -> Use Case persiste via Port implementado por Prisma*Repository (infrastructure/)
           -> Prisma Client ($extends centavos <-> reais) -> PostgreSQL
```

---

## 5. Persistência e Integridade de Dados

- **Schema Prisma ([`prisma/schema.prisma`](../prisma/schema.prisma)):** 15 modelos relacionais em PostgreSQL.
- **Migrations Versionadas (`prisma/migrations`):**
  - `20260724021325_init`: estrutura base multi-tenant.
  - `20260804220000_money_as_integers`: conversão de campos monetários para centavos (`INTEGER`) e percentuais para basis points (`INTEGER`).
  - `20260804223000_agendamento_duration`: coluna `duracao_minutos` explícita em `agendamentos`.
  - `20260804224000_financial_integrity_constraints`: constraints `CHECK` no PostgreSQL impedindo valores negativos e percentuais inválidos.
  - `20260804225000_agendamento_observacoes`: coluna `observacoes` em `agendamentos`.

---

## 6. Dívidas Técnicas e Divergências Mapeadas na Auditoria (2026-10-19)

Os itens abaixo foram verificados no código atual e compõem o plano de convergência para a arquitetura `DEC-024` (listados em [`TAREFAS.md`](TAREFAS.md)):

1. **Transações `Serializable` incompletas:**
   - [`POST /api/atendimentos/fechar`](../src/app/api/atendimentos/fechar/route.ts#L152) e [`POST /api/saldos/pagar`](../src/app/api/saldos/pagar/route.ts#L43) usam `withSerializableRetry`, mas omitiram `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` em `db.$transaction`.
   - [`PUT /api/agenda/reagendar`](../src/app/api/agenda/reagendar/route.ts#L42), [`POST /api/agenda/bloqueio`](../src/app/api/agenda/bloqueio/route.ts#L72) e [`POST /api/profissional/bloqueio`](../src/app/api/profissional/bloqueio/route.ts#L52) verificam conflito e gravam sem transação.
2. **Falhas de Isolamento Multi-Tenant e Segurança de Token:**
   - **IDOR em Upsell:** [`POST /api/servicos/upsell`](../src/app/api/servicos/upsell/route.ts#L23) vincula `adicionalId` sem verificar se pertence ao `salonId` da sessão e se está `ativo: true`.
   - **Token de convite indistinguível de sessão:** [`POST /api/profissionais/convite`](../src/app/api/profissionais/convite/route.ts#L59) assina um JWT com `role: 'profissional'` aceito pelo middleware caso seja injetado no cookie `fechou-session`.
   - **Soft-delete (`ativo: true`) omitido:** Login profissional, aceite de convite e vínculo de réguas não filtram `ativo: true` em todas as consultas.
3. **Código Morto e Duplicações de Domínio:**
   - `src/lib/calcFatias.ts` (arquivo histórico removido nas waves) (que contém `TAXAS_MAQUININHA`) é código morto não utilizado por nenhuma rota ou página.
   - Duplicação de rotas de bloqueio (`/api/agenda/bloqueio` vs `/api/profissional/bloqueio`), convite (`convite` vs `criar-acesso`) e catálogo público (`agenda/publica` vs `agendar/[slug]`).
   - Bloqueio de horário cria um cliente artificial `"Bloqueio de Horario"` (`ativo: true`) porque `clienteId` e `servicoId` são obrigatórios em `Agendamento`.
4. **Inconsistência de Horário Civil e UI:**
   - `/api/historico`, `/api/resumo` e `/api/clientes/[id]/historico` usam timezone local do processo em vez do horário civil UTC (`src/lib/agenda-time.ts`).
   - `/api/agenda-grid` mantém `horaAbertura = '08:00'` e `horaFechamento = '20:00'` hardcoded.
   - No frontend, o botão de copiar Link Pessoal no portal profissional gera `/${slug}?profissional=${id}` em vez de `/${slug}/agendar?profissional=${id}`, e a página `/dashboard` está quebrada por esperar contrato antigo de `/api/resumo`.
