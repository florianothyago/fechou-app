---
tags: [fechou, product, prd, requirements, dec-024, dec-025]
created: 2026-10-19
updated: 2026-10-19
status: vigente
source_reference: reference/PRD-source.md
---

# PRD — Product Requirements Document (Fechou)

> **Objetivo deste documento:** Servir como especificação executável de Requisitos Funcionais (`RF-*`), Requisitos Não-Funcionais (`RNF-*`), Jornadas de Usuário, Casos de Borda e Critérios de Aceite para agentes de IA e desenvolvedores, mantendo rastreabilidade com as referências de produto importadas do Brain ([`Fechou - PRD.md`](reference/PRD-source.md) e [`Fechou - Business-Rules.md`](Business-Rules.md)) e com as Specs dos 6 Subdomínios (`docs/modules/*.md`).

---

## 1. Visão do Produto e Os 3 Pilares Estratégicos (`DEC-025`)

O **Fechou** é um SaaS multi-tenant para salões de beleza estruturado em **três pilares integrados**:

1. **Pilar 1 — Agendamento para Cliente e Profissional (`agenda` + `catalogo` + `identidade`):**
   - **Para a Cliente:** Agendamento público sem senha (`DEC-009`) pelo **Link Master do Salão** (`/[slug]/agendar`) ou pelo **Link Pessoal da Profissional** (`/[slug]/agendar?profissional=[id]`, `DEC-022`).
   - **Para a Profissional:** Portal dedicado (`/profissional`) onde visualiza sua agenda, copia seu link pessoal, bloqueia horários de indisponibilidade, cancela agendamentos próprios e fecha suas próprias comandas (`DEC-021`).
2. **Pilar 2 — Fechamento, Repasse de Comissões e Financeiro do Dia e do Mês (`financeiro`):**
   - **Motor de Comissões Determinístico (`ComissionEngine`):** Cálculo item a item sobre o valor bruto do serviço (`BR-COM-012`), réguas de 3 vias (**Fatia A Salão / Fatia B Produto / Fatia C Execução**), parceria entre profissionais, modos de adicional (`'herda' | 'proprio' | 'fixo'`), sublocação e **100% da gorjeta (`valorGorjeta`) para a executora** (`BR-FIN-004`).
   - **Visão Financeira Dupla para a Gestora (`BR-FIN-009`):**
     - **Visão do Dia (Operacional / Caixa):** Entradas do dia por forma de pagamento (`dinheiro`, `pix`, `debito`, `credito_vista`, `credito_parcelado`), comandas `'finalizado'` hoje e repasses do dia.
     - **Visão do Mês (Gerencial / DRE e Comissões):** Faturamento bruto mensal, retenção do salão (`lucroSalao`), total de comissões geradas vs. repasses pagos (`Ledger`) / saldos pendentes (`SaldoProfissional.saldoAPagar`) e `aluguelMensal` de sublocadas.
3. **Pilar 3 — CRM Ativo, Hooks de Mensagem e Retenção Inteligente (`clientes` + `comunicacao`):**
   - **Gatilhos Operacionais da Agenda (`BR-MSG-001`):** Disparo automático de hooks em 4 momentos: `agendamento.criado` (confirmação imediata), `agendamento.lembrete` (pré-atendimento), `agendamento.alterado` (reagendamento ou cancelamento) e `atendimento.concluido` (pós-atendimento ao fechar comanda).
   - **Retenção Inteligente de Clientes Sumidas (`BR-CRM-001..003`):** Cálculo automático do ciclo de retorno de cada cliente (média histórica de visitas `'finalizado'` quando $\ge 2$ visitas ou fallback padrão de 60 dias do salão). Clientes que atingem o limite entram na fila **"Clientes para Reativar"** (modo híbrido: disparo assistido 1-clique/lote ou 100% automático via webhook).
   - **Campanhas de Promoção e Envio Direto (`BR-MSG-002`):** Disparo de promoções segmentadas e mensagens diretas pelo CRM, protegidas por trava anti-spam (`BR-CRM-004`).

---

## 2. Personas, Papéis (`RBAC` em `src/lib/authz.ts`) e Superfícies

| Persona | Papel JWT (`role`) | Código RBAC (`authz.ts`) | Superfícies UI | Escopo de Acesso |
| :--- | :--- | :---: | :--- | :--- |
| **Gestora do Salão** | `gestor` | `G` (e rotas `A`) | `/`, `/agenda`, `/clientes`, `/cadastros`, `/financeiro`, `/dashboard`, `/configuracoes`, `/onboarding` | Acesso administrativo completo dentro do `salonId`. |
| **Profissional** | `profissional` | `R` (e rotas `A`) | `/profissional`, `/aceitar-convite` | Escopo restrito ao próprio `profissionalId` + `salonId` (agenda própria, saldo, serviços, link pessoal, bloqueio, cancelamento próprio e fechamento de comanda própria). |
| **Cliente Final** | *Anônimo* | `P` | `/[slug]/agendar` | Escopo público por `slug` do salão para reserva sem senha. |

---

## 3. Matriz de Requisitos Funcionais (`RF-*`) por Subdomínio

### 3.1. Subdomínio `identidade` (`Spec:` [`docs/modules/identidade.md`](../modules/identidade.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-IDN-001`** | Registro público de novo salão (`Salon`) e gestora (`Usuario`) em `POST /api/auth/register`. | `BR-TEN-001`, `BR-ONB-001` | `OK` | Cria `Salon` + `Usuario(profissionalId=null)` em transação e emite cookie `fechou-session`. |
| **`RF-IDN-002`** | Autenticação Stateless Edge JWT (`fechou-session`) e injeção de headers de tenant. | `BR-AUT-001..005`, `DEC-014` | `GAP LOGIN ATIVO (WP-001)` | Middleware valida assinatura e injeta `x-salon-id`, `x-user-id`, `x-user-role`, `x-profissional-id`; login profissional deve exigir `profissional.ativo === true`. |
| **`RF-IDN-003`** | Emissão de link de convite temporário para profissional (`POST /api/profissionais/convite`). | `BR-AUT-006`, `DEC-023` | `GAP TOKEN (WP-001)` | JWT de convite deve ter claim `purpose: 'invite'` e ser recusado como sessão no Middleware. |
| **`RF-IDN-004`** | Aceite de convite e definição de senha própria pela profissional (`/aceitar-convite`). | `BR-AUT-005..006`, `DEC-023` | `OK` | Valida token `purpose: 'invite'`, exige `profissional.ativo === true` e persiste `Usuario` com hash `bcrypt`. |
| **`RF-IDN-005`** | Configuração de expediente do salão (`horaAbertura`, `horaFechamento`) e parâmetros de CRM/Webhook (`PUT /api/configuracoes`). | `BR-CAD-005`, `DEC-025` | `PARCIAL` | Persiste horários (`0..1440`), ciclo default de reativação (60d), cooldown (15d) e URL de Webhook. |

### 3.2. Subdomínio `catalogo` (`Spec:` [`docs/modules/catalogo.md`](../modules/catalogo.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-CAT-001`** | Gestão de Profissionais (`comissionada`, `sublocada`, `aluguelMensal`, `geraFinanceiro`) com soft-delete. | `BR-CAD-003`, `BR-CAD-004` | `OK` | Inativação (`ativo: false`) preserva histórico; listagens filtram `salonId` + `ativo: true`. |
| **`RF-CAT-002`** | Gestão de Serviços principais (`nome`, `precoBase`, `duracaoMinutos`) com soft-delete. | `BR-CAD-001`, `BR-CAD-004` | `OK` | Exige `precoBase > 0` e `duracaoMinutos > 0` dentro do `salonId`. |
| **`RF-CAT-003`** | Gestão de Adicionais/Upsells (`'herda'`, `'proprio'`, `'fixo'`) e vínculo N:N em `POST /api/servicos/upsell`. | `BR-TEN-002`, `BR-CAD-002`, `BR-COM-007` | `BUG IDOR (WP-001)` | Vínculo `ServicoAdicional` deve validar que `servicoId` e `adicionalId` pertencem ao mesmo `salonId` e estão `ativo: true`. |
| **`RF-CAT-004`** | Gestão de Réguas de Comissão de 3 vias (`ReguaComissao` e `ReguaComissaoAdicional`: `percentualA + B + C = 100`). | `BR-COM-002..003`, `BR-COM-010` | `OK` | Soma `A + B + C = 100%` validada na entidade de domínio. |

### 3.3. Subdomínio `clientes` (`Spec:` [`docs/modules/clientes.md`](../modules/clientes.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-CLI-001`** | Cadastro, listagem e flag `optOutComunicacao` de clientes (`GET, POST /api/clientes`). | `BR-CLI-002`, `BR-CLI-005`, `BR-CRM-004` | `PARCIAL` | Telefone normalizado dentro do `salonId`; filtra cliente dummy de bloqueio; suporta `optOutComunicacao`. |
| **`RF-CLI-002`** | Ficha 360 da Cliente com histórico de visitas (`GET /api/clientes/[id]/historico`). | `BR-CLI-004`, `BR-AGE-004` | `GAP TZ` | Consultas de data devem usar `src/shared/civil-time` (UTC wall-clock). |
| **`RF-CLI-003`** | Cálculo Inteligente do Ciclo de Retorno da Cliente (média histórica $\ge 2$ visitas `'finalizado'` ou fallback 60 dias). | `BR-CRM-001`, `DEC-025` | `NOVO (DEC-025)` | `RetentionPolicy` calcula média de intervalo entre visitas `'finalizado'` (clamp 7..180 dias) ou usa default do salão (60d). |
| **`RF-CLI-004`** | Fila diária de "Clientes para Reativar" (`GET /api/clientes/reativacao`) com filtro anti-spam (`BR-CRM-004`). | `BR-CRM-002..004`, `DEC-025` | `NOVO (DEC-025)` | Lista clientes com `diasSemVir >= cicloEsperado`, sem agendamento futuro (`'agendado'`), sem promo/reativação nos últimos 15d e sem opt-out. |

### 3.4. Subdomínio `agenda` (`Spec:` [`docs/modules/agenda.md`](../modules/agenda.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-AGE-001`** | Cálculo de slots livres (`GET /api/agenda/disponibilidade`) considerando serviço + adicionais, expediente e bloqueios. | `BR-AGE-001..002`, `BR-AGE-004` | `OK` | Slots de 30min em UTC wall-clock sem colisão com `OCCUPIED_APPOINTMENT_STATUSES`. |
| **`RF-AGE-002`** | Reserva pública sem senha via Link Master (`/[slug]/agendar`) e Link Pessoal (`?profissional=[id]`) em `POST /api/agendar/[slug]`. | `BR-CLI-001`, `DEC-009`, `DEC-022` | `OK` | Transação `Serializable` + emissão do evento `agendamento.criado`. |
| **`RF-AGE-003`** | Criação interna de agendamento pela gestora (`POST /api/agenda`) com adicionais. | `BR-AGE-001`, `BR-AGE-003` | `OK` | Transação `Serializable` + emissão do evento `agendamento.criado`. |
| **`RF-AGE-004`** | Reagendamento (`PUT /api/agenda/reagendar`) com revalidação atômica de conflito. | `BR-AGE-003`, `BR-AGE-007` | `BUG TX (WP-001)` | Deve executar leitura de conflito + update em `TransactionIsolationLevel.Serializable` e emitir `agendamento.alterado`. |
| **`RF-AGE-005`** | Máquina de Estados (`'agendado'`, `'em_atendimento'`, `'finalizado'`, `'cancelado'`, `'nao_compareceu'`, `'bloqueado'`), `PUT /api/agenda/cancelar` e `PUT /api/agenda/no-show`. | `BR-AGE-006`, `DEC-021` | `OK` | Impede alterar `'finalizado'`; profissional só cancela próprio atendimento; cancelamento emite `agendamento.alterado`. |
| **`RF-AGE-006`** | Bloqueio de horários na agenda (`POST /api/agenda/bloqueio` e `POST /api/profissional/bloqueio`). | `DEC-021` | `BUG TX (WP-001)` | Deve verificar colisão e criar bloqueio dentro de `TransactionIsolationLevel.Serializable`. |
| **`RF-AGE-007`** | Portal da Profissional (`/profissional`) com cópia correta do Link Pessoal (`/[slug]/agendar?profissional=[id]`). | `BR-PRO-001..005`, `DEC-021`, `DEC-022` | `BUG UI (WP-001)` | Corrigir botão "Copiar Meu Link" em `src/app/profissional/page.tsx` para incluir `/agendar`. |

### 3.5. Subdomínio `financeiro` (`Spec:` [`docs/modules/financeiro.md`](../modules/financeiro.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-FIN-001`** | Cálculo puro de comissões (`ComissionEngine`) sobre valor bruto (`BR-COM-012`), 3 vias A/B/C, parceria, modos de adicional e sublocada. | `BR-COM-001..012`, `DEC-025` | `OK` | Domínio 100% puro; remover arquivo morto `src/lib/calcFatias.ts`. |
| **`RF-FIN-002`** | Fechamento Atômico de Comanda (`POST /api/atendimentos/fechar`) com 100% da `valorGorjeta` para a executora e hook pós-atendimento. | `BR-AGE-008`, `BR-FIN-001..005`, `DEC-021`, `DEC-025` | `BUG TX/TIP (WP-001)` | Declarar `IsolationLevel.Serializable`, creditar 100% da `valorGorjeta` em `SaldoProfissional.saldoAPagar` e emitir `atendimento.concluido`. |
| **`RF-FIN-003`** | Liquidação / Repasse de Saldo Profissional (`POST /api/saldos/pagar`) com proteção concorrente. | `BR-FIN-006`, `BR-FIN-007` | `BUG TX (WP-001)` | Declarar `IsolationLevel.Serializable` explícito e impedir `saldoAPagar < 0` sob concorrência. |
| **`RF-FIN-004`** | Livro-Razão Imutável (`Ledger` append-only). | `BR-FIN-008`, `DEC-002` | `OK` | Zero `DELETE` em `Ledger`, `Pagamento` e `Comissao`. |
| **`RF-FIN-005`** | Visão Financeira do **Dia** e do **Mês** (`GET /api/resumo`, `GET /api/historico`, `GET /api/saldos`). | `BR-FIN-009`, `DEC-025` | `BUG UI/TZ` | Alinhar contrato de `/api/resumo` e `/api/historico` com `/dashboard` e `/financeiro` usando UTC wall-clock. |

### 3.6. Subdomínio `comunicacao` (`Spec:` [`docs/modules/comunicacao.md`](../modules/comunicacao.md))
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Status Atual (`As-Is`) | Critério de Aceite Executável |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-MSG-001`** | Processamento dos 4 Hooks Transacionais da Agenda (`criado`, `lembrete`, `alterado`, `concluido`). | `BR-MSG-001`, `BR-MSG-003`, `DEC-025` | `NOVO (DEC-025)` | Persiste `MensagemDisparo` (Outbox) com chave de idempotência e aciona `HttpWebhookMessagingGateway` sem quebrar a transação de origem (`RNF-REL-001`). |
| **`RF-MSG-002`** | Disparo de Reativação de Clientes Inativas (`POST /api/crm/reativacao/disparar`) respeitando `BR-CRM-004`. | `BR-CRM-003..004`, `BR-MSG-003` | `NOVO (DEC-025)` | Valida ausência de agendamento futuro `'agendado'`, cooldown de 15 dias e `optOutComunicacao === false`. |
| **`RF-MSG-003`** | Criação e Disparo de Campanhas de Promoção (`POST /api/crm/campanhas`) e Mensagens Diretas (`POST /api/crm/mensagens`). | `BR-MSG-002`, `BR-CRM-004`, `DEC-025` | `NOVO (DEC-025)` | Filtra base elegível pelas travas `BR-CRM-004`, registra em `CampanhaComunicacao`/`MensagemDisparo` e dispara via Webhook ou links `wa.me`. |
| **`RF-MSG-004`** | Geração de URL `wa.me` de 1-Clique e Log Auditável de Mensagens Enviadas/Bloqueadas/Falhas. | `BR-MSG-003..004`, `DEC-025` | `NOVO (DEC-025)` | Cada registro de mensagem expõe `whatsappUrl` formatada e histórico consultável por cliente e salão. |

---

## 4. Matriz de Requisitos Não-Funcionais (`RNF-*`)

| ID | Atributo de Qualidade | Regra Obrigatória | Gate de Verificação Automatizada |
| :--- | :--- | :--- | :--- |
| **`RNF-SEC-001`** | Isolamento Multi-Tenant | 100% dos repositórios exigem `salonId` e validam propriedade de FKs relacionadas (`BR-TEN-001`, `BR-TEN-002`). | `ARCH-006` + Testes Cross-Tenant |
| **`RNF-SEC-002`** | Sessão vs. Convite | Cookie `fechou-session` validado no Edge Middleware; token de convite exige `purpose: 'invite'`. | `ARCH-006` + Testes de Auth |
| **`RNF-CON-001`** | Isolamento `Serializable` | Reservas, reagendamentos, bloqueios, fechamentos e repasses usam `TransactionIsolationLevel.Serializable` + `withSerializableRetry`. | `ARCH-005` + Testes de Concorrência PostgreSQL |
| **`RNF-AUD-001`** | Imutabilidade Contábil | Zero `DELETE` em `Ledger`/`Pagamento`/`Comissao`; soft-delete (`ativo: false`) em cadastros. | Revisão de Ports + Testes |
| **`RNF-TIM-001`** | Horário Civil Determinístico | Datas operacionais usam `src/shared/civil-time` (UTC wall-clock), nunca `new Date(y, m, d)` local. | Testes de Timezone / Civil-Time |
| **`RNF-REL-001`** | Desacoplamento de Hooks | Falha externa no Webhook de mensagem registra `status: 'FALHOU'` na Outbox, mas **nunca** reverte o agendamento ou fechamento. | Testes Unitários de UseCase com Mock de Falha no Webhook |
| **`RNF-ARC-001`** | Arquitetura Modular (`DEC-024`) | 6 subdomínios em `src/modules/` com camadas `domain`, `application` e `infrastructure` isoladas e Route Handlers finos. | `npm run test:arch` (`ARCH-001` a `ARCH-006`) |
