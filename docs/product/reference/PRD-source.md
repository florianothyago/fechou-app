---
date: 2026-10-19
updated: 2026-10-19
type: note
tags: ["note", "fechou", "product", "prd", "requirements", "dec-024", "dec-025"]
ai-first: true
project: "[[wiki/projects/Fechou|Fechou]]"
related-projects: ["[[wiki/projects/Fechou|Fechou]]"]
related-people: ["[[wiki/entities/Thyago|Thyago]]"]
freshness: current
title: Fechou - PRD (Product Requirements Document)
aliases: ["Fechou - PRD", "PRD Fechou", "Requisitos do Produto Fechou"]
knowledge_kind: fact
area: product
created: 2026-10-19
source_of_truth: true
---

## For future agent
Canonical Product Requirements Document (PRD) for [[wiki/projects/Fechou|Fechou]], approved by [[wiki/entities/Thyago|Thyago]] on 2026-10-19 (`DEC-024`, `DEC-025`). Defines the 3 product pillars, personas, end-to-end user journeys, edge cases, Functional Requirements (`RF-*`) across the 6 subdomains (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao`), Non-Functional Requirements (`RNF-*`), and Non-Goals. Mirrored for technical agent execution at `file://docs/product/PRD.md`.

# Fechou - PRD (Product Requirements Document)

> **Objetivo deste documento:** Especificar de ponta a ponta os Requisitos Funcionais (`RF-*`), Requisitos Não-Funcionais (`RNF-*`), Jornadas de Usuário, Casos de Borda e Critérios de Aceite do **Fechou**, conectando a visão de produto ([[wiki/projects/Fechou/Product/Fechou - Product-Vision-Proposal|Visão de Produto]]) e as regras de negócio ([[wiki/projects/Fechou/Product/Fechou - Business-Rules|Business-Rules]]) às especificações técnicas dos 6 módulos (`DEC-024` / `DEC-025`).

---

## 1. Visão do Produto e Os 3 Pilares Estratégicos

O **Fechou** é um SaaS multi-tenant para salões de beleza que elimina o abismo entre a agenda operacional, o fechamento financeiro/repasse de comissões e a retenção de clientes:

1. **Pilar 1 - Agendamento para Cliente e Profissional (`agenda` + `catalogo` + `identidade`):**
   - **Para a Cliente:** Agendamento público rápido e sem senha (`DEC-009`), tanto pelo **Link Master do Salão** (`/[slug]/agendar`) quanto pelo **Link Pessoal da Profissional** (`/[slug]/agendar?profissional=[id]`, `DEC-022`), com reagendamento autônomo (`/[slug]/reagendar/[id]`).
   - **Para a Profissional:** Portal dedicado (`/profissional`) onde consulta sua agenda, bloqueia horários de indisponibilidade, cancela agendamentos próprios e fecha suas próprias comandas (`DEC-021`).
2. **Pilar 2 - Fechamento, Repasse de Comissões e Financeiro do Dia e do Mês (`financeiro`):**
   - **Motor de Comissões Determinístico:** Cálculo item a item (serviço + adicionais) sobre o valor bruto (`BR-COM-012`), suportando réguas de 3 vias (**Fatia A Salão / Fatia B Produto / Fatia C Execução** nos Modelos A, B e C), parceria entre profissionais, dedução de taxa de assistente, profissional sublocada e **100% da gorjeta para a executora** (`BR-FIN-004`).
   - **Visão Financeira do Dia e do Mês para a Gestora (`BR-FIN-009`):** Controle do **Dia** (caixa diário por forma de pagamento, despesas do dia, comandas fechadas hoje e fechamento de caixa) e controle do **Mês** (DRE mensal, faturamento bruto, comissões geradas, repasses pagos vs. saldos pendentes das profissionais e lucro líquido).
3. **Pilar 3 - CRM Ativo, Hooks de Mensagem e Retenção Inteligente (`clientes` + `comunicacao`):**
   - **Gatilhos Operacionais da Agenda (`BR-MSG-001`):** Disparo automático de hooks quando um agendamento é criado (confirmação), antes do horário (lembrete), quando é reagendado/cancelado e quando o atendimento é concluído.
   - **Retenção Inteligente de Clientes Sumidas (`BR-CRM-001..003`):** Monitoramento automático do ciclo de retorno de cada cliente (média histórica de visitas da própria cliente ou padrão de 60 dias do salão). Quando a cliente ultrapassa seu ciclo sem agendar, o sistema prepara a mensagem de reativação na fila diária da gestora (com opção de disparo assistido 1-clique/lote ou 100% automático).
   - **Campanhas de Promoção e Disparo Direto (`BR-MSG-002`):** Envio de campanhas promocionais segmentadas e mensagens diretas pelo CRM, protegidas por trava anti-spam (`BR-CRM-004`).

---

## 2. Personas, Papéis (`RBAC`) e Superfícies

| Persona | Papel no Token (`role`) | Código RBAC | Superfícies Principais | Escopo de Permissão |
| :--- | :--- | :--- | :--- | :--- |
| **Gestora / Dona do Salão** | `gestor` | `G` (e `A`) | `/`, `/clientes`, `/cadastros`, `/financeiro`, `/historico`, `/relatorios`, `/dashboard`, `/configuracoes` | Acesso administrativo integral dentro do seu `salonId` (agenda geral, catálogo, réguas, fechamento, estorno, repasse de saldos, caixa diário, DRE mensal, CRM e campanhas). |
| **Profissional Parceira (Comissionada ou Sublocada)** | `profissional` | `R` (e `A`) | `/profissional`, `/aceitar-convite` | Acesso autenticado estritamente restrito ao próprio `profissionalId` + `salonId`: ver própria agenda/saldo/serviços, copiar link pessoal, bloquear próprios horários, cancelar agendamentos próprios e fechar comandas próprias (`DEC-021`). |
| **Cliente do Salão** | *Sem login* | `P` | `/[slug]/agendar`, `/[slug]/reagendar/[id]` | Acesso público anônimo escopado pelo `slug` do salão (Link Master ou Link Pessoal da profissional) para consultar disponibilidade, reservar horário e reagendar. |

---

## 3. Jornadas Ponta a Ponta (User Flows)

### Jornada 1 - Onboarding do Salão e Convite de Profissionais (`identidade` + `catalogo`)
1. Gestora cria conta e salão em `/registro` (`slug` único, horários de funcionamento, dados básicos).
2. No wizard de onboarding (`/onboarding`) ou em `/cadastros`, cadastra serviços, réguas de comissão (soma A+B+C = 100%), adicionais e profissionais.
3. Gestora gera link de convite temporário para a profissional (`POST /api/profissionais/convite`, `DEC-023` com claim `purpose: 'invite'`).
4. Profissional abre `/aceitar-convite?token=...`, define sua senha e passa a acessar `/profissional`.

### Jornada 2 - Agendamento da Cliente e Gatilho de Confirmação (`agenda` + `clientes` + `comunicacao`)
1. Cliente acessa `/[slug]/agendar` (escolhe profissional ou "Qualquer Profissional") ou `/[slug]/agendar?profissional=[id]` (Link Pessoal da profissional com pré-seleção fixa, `DEC-022`).
2. Seleciona serviço principal e adicionais opcionais; o `DisponibilidadeEngine` calcula os slots livres somando a duração total e descontando agendamentos ativos e bloqueios.
3. Cliente informa Nome e WhatsApp; o sistema normaliza o telefone, localiza ou cria o registro de `Cliente` no `salonId` e grava o `Agendamento` em transação `Serializable`.
4. **Hook Automático (`agendamento.criado`):** O módulo `comunicacao` registra o evento na Outbox e dispara a mensagem de confirmação para a cliente contendo data/hora, serviço, profissional e link `/[slug]/reagendar/[id]`.

### Jornada 3 - Execução do Atendimento e Fechamento de Comanda (`agenda` + `financeiro` + `comunicacao`)
1. No dia do atendimento, o status avança (`agendado` $\rightarrow$ `em_atendimento`). Adicionais vendidos na cadeira (upsells) podem ser incluídos.
2. Ao finalizar, a Gestora (ou a própria Profissional via `/profissional`, `DEC-021`) aciona o **Fechamento da Comanda** informando: forma de pagamento (`Pix`, `Credito`, `Debito`, `Dinheiro`), desconto opcional (`valorDesconto`), gorjeta opcional (`valorGorjeta`), régua/parceira de insumo e flag de taxa de assistente.
3. Em uma única transação `Serializable`:
   - O `ComissionEngine` calcula as fatias sobre o valor bruto de cada item (`BR-COM-001`, `BR-COM-012`);
   - Atribui `100%` da gorjeta à executora principal (`BR-FIN-004`);
   - Persiste `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger` (`tipo: 'entrada'`) e incrementa `SaldoProfissional.saldoAPagar`;
   - Marca o agendamento como `finalizado`.
4. **Hook Automático (`atendimento.concluido`):** O módulo `comunicacao` dispara mensagem pós-atendimento para a cliente.

### Jornada 4 - Gestão Financeira do Dia, do Mês e Repasse de Comissões (`financeiro`)
1. **Visão do Dia (Operação / Caixa):** A gestora acompanha em tempo real quanto entrou hoje em cada meio de pagamento, quais comandas foram fechadas, lança despesas do dia e realiza a conferência/fechamento de caixa diário (`POST /api/financeiro/fechamento-caixa`).
2. **Visão do Mês (Gerencial / DRE e Comissões):** A gestora analisa o acumulado do mês: faturamento bruto, total retido pelo salão (Fatia A + Fatia B quando produto é do salão), total de comissões geradas por profissional, despesas mensais e lucro líquido.
3. **Liquidação / Repasse de Saldo (`POST /api/saldos/pagar`):** Em transação `Serializable`, a gestora registra o pagamento parcial ou total do saldo devido à profissional, gerando lançamento `saida` (`categoria: 'comissao'`) no `Ledger` e abatendo `SaldoProfissional.saldoAPagar`.
4. **Correção Auditável (`POST /api/transacoes/[id]/estornar`):** Caso um lançamento precise ser desfeito, a gestora emite um lançamento compensatório no `Ledger` (`estornoDeId`, sem `DELETE`), revertendo atomicamente o saldo profissional vinculado.

### Jornada 5 - CRM Ativo, Reativação de Clientes Sumidas e Promoções (`clientes` + `comunicacao`)
1. **Avaliação Diária de Ciclo de Retorno:** O módulo `clientes` calcula o intervalo esperado de retorno de cada cliente (média histórica de suas visitas concluídas quando $\ge 2$ visitas, ou padrão de 60 dias do salão, `BR-CRM-001`).
2. **Fila de Reativação:** Clientes que atingiram ou ultrapassaram seu ciclo esperado (ex.: 2 meses sem vir) e não possuem agendamento futuro nem receberam mensagem nos últimos 15 dias (`BR-CRM-004`) aparecem na aba **"Para Reativar"** do CRM com mensagem personalizada pronta (incluindo o Link de Agendamento do salão).
3. **Disparo Híbrido:** Se o salão estiver em modo automático, o módulo `comunicacao` dispara via Webhook; se estiver em modo assistido (default), a gestora dispara em lote via Webhook ou individualmente com 1 clique no WhatsApp.
4. **Campanhas de Promoção:** A gestora cria uma promoção (ex.: Semana da Hidratação), seleciona o público-alvo no CRM, visualiza quantas clientes estão elegíveis (após filtro anti-spam de 15 dias e opt-out) e dispara a campanha.

---

## 4. Matriz de Requisitos Funcionais (`RF-*`) por Subdomínio

### 4.1. Subdomínio `identidade`
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-IDN-001`** | Registro público de novo salão (`Salon`) + conta de gestora (`Usuario`) com geração de `slug` único. | `BR-TEN-001`, `BR-ONB-001` | `IMPLEMENTADO` | Cria `Salon` e `Usuario(role='gestor')` em transação e emite cookie JWT `fechou-session`. |
| **`RF-IDN-002`** | Login/Logout stateless com cookie `httpOnly` e injeção de headers (`x-salon-id`, `x-user-id`, `x-user-role`, `x-profissional-id`) no Middleware Edge. | `BR-AUT-001`, `BR-AUT-002`, `DEC-014` | `IMPLEMENTADO` | Rotas privadas leem contexto exclusivamente dos headers do middleware; senhas com `bcrypt`. |
| **`RF-IDN-003`** | Emissão de link de convite temporário para profissional pela gestora. | `BR-AUT-006`, `DEC-023` | `COM GAP (Wave 0)` | Token JWT de convite deve conter `purpose: 'invite'` e ser rejeitado pelo middleware como sessão direta. |
| **`RF-IDN-004`** | Aceite de convite pela profissional com definição de senha própria. | `BR-AUT-005`, `BR-AUT-006`, `DEC-023` | `IMPLEMENTADO` | Valida token `purpose: 'invite'`, verifica `profissional.ativo === true` e cria/atualiza `Usuario(role='profissional')`. |
| **`RF-IDN-005`** | Configuração de horários de funcionamento, dados do salão e parâmetros de CRM/Webhook. | `BR-CAD-005`, `DEC-025` | `PARCIAL` | Salva horários por dia da semana, prazo default de reativação (60d), cooldown (15d) e URL/secret de Webhook. |

### 4.2. Subdomínio `catalogo`
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-CAT-001`** | CRUD de Profissionais (`comissionado` e `sublocado`, valor de sublocação, flag `geraFinanceiro`, foto, telefone) com soft-delete (`ativo: false`). | `BR-CAD-003`, `BR-CAD-004` | `IMPLEMENTADO` | Inativação preserva histórico de agendamentos e transações; listagens filtram `ativo: true`. |
| **`RF-CAT-002`** | CRUD de Serviços principais (`nome`, `precoBase`, `duracaoMinutos`, `categoria`) com soft-delete. | `BR-CAD-001`, `BR-CAD-004` | `IMPLEMENTADO` | Exige `precoBase > 0` e `duracaoMinutos >= 5` escopados por `salonId`. |
| **`RF-CAT-003`** | CRUD de Adicionais / Upsells (`preco`, `duracao`, `comissaoModo`: `follow_service`, `custom_rule`, `fixed_value`) e vínculo N:N com serviços. | `BR-TEN-002`, `BR-CAD-002`, `BR-COM-007` | `COM BUG (Wave 0)` | Ao vincular `servicoId` + `adicionalId`, deve validar que **ambos** pertencem ao `salonId` e estão `ativo: true` (corrige IDOR). |
| **`RF-CAT-004`** | CRUD de Réguas de Comissão de 3 vias (`salaoPct`, `produtoPct`, `execucaoPct`, `taxaAssistente`) por serviço. | `BR-COM-002`, `BR-COM-003`, `BR-COM-010` | `IMPLEMENTADO` | Soma `salaoPct + produtoPct + execucaoPct` deve ser exatamente `100%` (tolerância `0.01`). |

### 4.3. Subdomínio `clientes` (CRM & Retenção Inteligente)
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-CLI-001`** | Cadastro, busca, edição, inativação (`ativo: false`) e gestão de consentimento (`optOutComunicacao`) de clientes do salão. | `BR-CLI-002`, `BR-CLI-005`, `BR-CRM-004` | `PARCIAL` | Telefone normalizado em dígitos; suporta flag `optOutComunicacao` para bloqueio de campanhas/reativação. |
| **`RF-CLI-002`** | Ficha 360 da Cliente com histórico de atendimentos, gasto total, ticket médio, última visita e histórico de mensagens enviadas. | `BR-CLI-004`, `BR-AGE-004` | `COM GAP` | Intervalos de data devem usar `agenda-time` (UTC wall-clock); exibe métricas e timeline de visitas. |
| **`RF-CLI-003`** | Cálculo Inteligente do Ciclo de Retorno da Cliente (média histórica de visitas quando $\ge 2$ concluídas ou fallback configurável de 60 dias). | `BR-CRM-001`, `DEC-025` | `NOVO (DEC-025)` | Função pura de domínio `RetentionPolicy.calcularCicloRetorno(visitasConcluidas, fallbackDias)` testada unitariamente. |
| **`RF-CLI-004`** | Fila diária de "Clientes para Reativar" filtrada automaticamente pelas travas de elegibilidade (sem agendamento futuro, fora do cooldown de 15d e sem opt-out). | `BR-CRM-002`, `BR-CRM-003`, `BR-CRM-004` | `NOVO (DEC-025)` | Retorna lista de clientes atrasadas com dias de inatividade, ciclo esperado e sugestão de mensagem pronta. |

### 4.4. Subdomínio `agenda`
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-AGE-001`** | Motor de Disponibilidade (`DisponibilidadeEngine`) considerando expediente do salão, duração total (serviço + adicionais), agendamentos ativos e bloqueios pessoais. | `BR-AGE-001`, `BR-AGE-002`, `BR-AGE-004` | `IMPLEMENTADO` | Retorna slots de 30 em 30 min sem sobreposição; suporta busca por profissional específica ou "Qualquer Profissional". |
| **`RF-AGE-002`** | Agendamento Público sem login via Link Master (`/[slug]/agendar`) e Link Pessoal da Profissional (`/[slug]/agendar?profissional=[id]`). | `BR-CLI-001`, `DEC-009`, `DEC-022` | `IMPLEMENTADO` | Reserva em transação `Serializable`; Link Pessoal trava a seleção na profissional indicada. |
| **`RF-AGE-003`** | Criação interna de agendamento pela gestora com suporte a múltiplos adicionais. | `BR-AGE-001`, `BR-AGE-003` | `IMPLEMENTADO` | Grava em transação `Serializable` com retry automático (`P2034`) e dispara hook `agendamento.criado`. |
| **`RF-AGE-004`** | Reagendamento (interno pela gestora e público pela cliente em `/[slug]/reagendar/[id]`) com revalidação transacional de colisão. | `BR-AGE-003`, `BR-AGE-007` | `COM BUG (Wave 0)` | Verificação de conflito + update devem ocorrer dentro de transação `Serializable` e disparar hook `agendamento.alterado`. |
| **`RF-AGE-005`** | Transições da Máquina de Estados do Atendimento (`agendado`, `em_atendimento`, `finalizado`, `cancelado`, `nao_compareceu`, `bloqueado`) e cancelamento escopado pela profissional (`DEC-021`). | `BR-AGE-006`, `DEC-021` | `IMPLEMENTADO` | Impede cancelar/alterar atendimento já `finalizado`; profissional só cancela se `agendamento.profissionalId === session.profissionalId`. |
| **`RF-AGE-006`** | Bloqueio de horários (férias, almoço, compromisso pessoal) pela gestora ou pela própria profissional em sua agenda. | `DEC-021` | `COM BUG (Wave 0)` | Unificar rotas duplicadas em um único UseCase com transação `Serializable` verificando agendamentos existentes no período. |
| **`RF-AGE-007`** | Portal da Profissional (`/profissional`) com agenda própria, cópia do Link Pessoal correto (`/[slug]/agendar?profissional=[id]`), bloqueio, cancelamento e fechamento. | `BR-PRO-001..005`, `DEC-021`, `DEC-022` | `COM BUG UI (Wave 0)` | Corrigir URL do botão "Copiar Meu Link" em `/profissional` para incluir `/agendar`. |

### 4.5. Subdomínio `financeiro`
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-FIN-001`** | Motor Puro de Comissões (`ComissionEngine`) calculando fatias A/B/C por item sobre o valor bruto (`BR-COM-012`), parceria, assistente, modos de adicional e sublocada. | `BR-COM-001` a `BR-COM-012`, `DEC-025` | `IMPLEMENTADO` | Zero dependência de Prisma; calcula sob valor bruto e remove código morto `calcFatias.ts`. |
| **`RF-FIN-002`** | Fechamento Atômico de Comanda (pela gestora ou pela própria profissional) com registro de pagamento, comissões, ledger, saldo e 100% da gorjeta para a executora. | `BR-AGE-008`, `BR-FIN-001..005`, `DEC-021`, `DEC-025` | `COM BUG (Wave 0)` | Transação deve declarar explicitamente `IsolationLevel.Serializable`, creditar 100% da `valorGorjeta` no `SaldoProfissional.saldoAPagar` e emitir hook `atendimento.concluido`. |
| **`RF-FIN-003`** | Liquidação / Repasse de Saldo Profissional (`POST /api/saldos/pagar`) com baixa parcial ou total e lançamento de saída no Ledger. | `BR-FIN-006`, `BR-FIN-007` | `COM BUG (Wave 0)` | Transação deve declarar explicitamente `IsolationLevel.Serializable` e impedir saldo negativo sob concorrência. |
| **`RF-FIN-004`** | Livro-Razão Imutável (`Ledger`) e Estorno Compensatório (`POST /api/transacoes/[id]/estornar`) com reversão de saldo profissional. | `BR-FIN-008`, `DEC-002` | `IMPLEMENTADO` | Proibido `DELETE` em `Ledger`; estorno cria registro inverso vinculado por `estornoDeId`. |
| **`RF-FIN-005`** | Visão Financeira do **Dia** (Caixa Diário: entradas por meio de pagamento, saídas do dia, comandas do dia e `POST /api/financeiro/fechamento-caixa`). | `BR-FIN-009`, `DEC-025` | `PARCIAL` | Consultas de data devem usar `agenda-time` (UTC wall-clock); consolida caixa do dia e conferência cega/declarada. |
| **`RF-FIN-006`** | Visão Financeira do **Mês** (DRE Mensal: faturamento bruto, retenção do salão, comissões geradas vs. repasses pagos, despesas e lucro líquido). | `BR-FIN-009`, `DEC-025` | `COM BUG UI/TZ` | Alinha contrato entre `/api/resumo`, `/financeiro`, `/relatorios` e `/dashboard` usando limites de mês em UTC wall-clock. |

### 4.6. Subdomínio `comunicacao` (Hooks, Campanhas e Outbox)
| ID | Requisito Funcional | Regras `BR-*` / `DEC-*` | Estado no Código (`2026-10-19`) | Critério de Aceite |
| :--- | :--- | :--- | :--- | :--- |
| **`RF-MSG-001`** | Disparo de Hooks Transacionais de Agendamento (`agendamento.criado`, `agendamento.lembrete`, `agendamento.alterado`, `atendimento.concluido`). | `BR-MSG-001`, `BR-MSG-003`, `DEC-025` | `NOVO (DEC-025)` | Reage aos eventos da agenda/fechamento, renderiza template com variáveis da cliente/salão, persiste na Outbox (`MensagemDisparo`) e aciona o `WebhookAdapter` (sem bloquear a transação principal se o provedor externo oscilar). |
| **`RF-MSG-002`** | Disparo de Reativação de Clientes Inativas (individual, em lote ou automático) com validação obrigatória da trava anti-spam (`BR-CRM-004`). | `BR-CRM-003`, `BR-CRM-004`, `BR-MSG-003` | `NOVO (DEC-025)` | Bloqueia envio se cliente tiver agendamento futuro, se recebeu promo/reativação há menos de 15 dias ou se `optOutComunicacao = true`. |
| **`RF-MSG-003`** | Criação e Disparo de Campanhas de Promoção para a base elegível do salão + Envio de mensagem direta pelo CRM. | `BR-MSG-002`, `BR-CRM-004`, `DEC-025` | `NOVO (DEC-025)` | Permite criar campanha promocional, pré-visualizar total de clientes elegíveis (descontando travas `BR-CRM-004`) e disparar via Webhook ou lista de 1-clique `wa.me`. |
| **`RF-MSG-004`** | Geração de Link `wa.me` pré-formatado (Fallback de 1-Clique) e Histórico Auditável de Mensagens por Cliente/Salão. | `BR-MSG-003`, `BR-MSG-004`, `DEC-025` | `NOVO (DEC-025)` | Toda mensagem gerada disponibiliza URL `https://wa.me/...` pronta e registra status (`PENDENTE`, `ENVIADO`, `FALHOU`, `BLOQUEADO_REGRA`). |

---

## 5. Matriz de Requisitos Não-Funcionais (`RNF-*`)

| ID | Categoria | Especificação | Como é Verificado Automaticamente |
| :--- | :--- | :--- | :--- |
| **`RNF-SEC-001`** | Isolamento Multi-Tenant | 100% das queries, updates, vínculos N:N e disparos devem filtrar por `salonId`. | Teste de Arquitetura `ARCH-006` + Testes de Integração Cross-Tenant (`403`/`404`). |
| **`RNF-SEC-002`** | Segurança de Sessão e Convite | Sessão via JWT `httpOnly` validado no Edge Middleware; tokens de convite isolados com `purpose: 'invite'`. | Teste de Arquitetura `ARCH-006` (proíbe `getSession()` em rotas privadas) + Testes de Auth. |
| **`RNF-CON-001`** | Concorrência e Atomicidade | Operações de reserva/reagendamento/bloqueio de agenda, fechamento de comanda e pagamento de saldo devem usar `TransactionIsolationLevel.Serializable` + `withSerializableRetry`. | Teste de Arquitetura `ARCH-005` + Teste de Concorrência Real no PostgreSQL (`Promise.allSettled`). |
| **`RNF-AUD-001`** | Imutabilidade e Preservação Histórica | Proibido `DELETE` físico em `Ledger`, `Pagamento`, `Comissao`, `ComissaoBeneficiario` e cadastros mestres (`ativo: false`). | Revisão de Repositórios + Testes de Estorno e Soft-Delete. |
| **`RNF-TIM-001`** | Determinismo Temporal | Todas as datas de agenda e recortes diários/mensais financeiros devem usar componentes UTC wall-clock (`src/shared/civil-time`). | Banimento de `new Date(y, m, d)` local em rotas/casos de uso. |
| **`RNF-REL-001`** | Resiliência de Hooks/Mensageria | Uma falha ou timeout no Webhook externo de mensagens **nunca** pode abortar ou reverter o agendamento ou o fechamento de comanda (padrão Outbox/Best-Effort com log de falha). | Teste de Caso de Uso de Agenda/Financeiro com `WebhookAdapter` simulando erro `500`/timeout. |
| **`RNF-ARC-001`** | Conformidade Arquitetural (`DEC-024`) | Separação estrita em 6 módulos (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao`) com camadas `domain` (pura), `application` (ports/use-cases) e `infrastructure` (Prisma/Webhook) e Route Handlers finos. | Suíte `npm run test:arch` (`ARCH-001` a `ARCH-006`) rodando em $< 1\text{s}$ no Vitest. |

---

## 6. Casos de Borda Críticos (Edge Cases Mapeados)

1. **Cliente sumida há 2 meses que acabou de agendar para a semana que vem (`EC-CRM-01`):**
   - A última visita concluída dela foi há 65 dias, mas ela tem um agendamento `agendado` para daqui a 3 dias. A regra `BR-CRM-004` **bloqueia** a entrada dela na fila de reativação para não enviar mensagem constrangedora de "faz tempo que você não vem".
2. **Disparo de promoção logo após mensagem de reativação (`EC-CRM-02`):**
   - Se a cliente recebeu uma mensagem de reativação há 5 dias, ela entra no *cooldown* de 15 dias (`BR-CRM-004`) e é automaticamente filtrada de uma campanha promocional disparada hoje.
3. **Cliente em Cooldown que faz um novo agendamento (`EC-MSG-01`):**
   - Mesmo estando no *cooldown* promocional de 15 dias, se a cliente agendar um serviço hoje, o hook transacional `agendamento.criado` (`BR-MSG-001`) **é disparado normalmente**, pois confirmações e lembretes operacionais não são spam promocional.
4. **Falha no servidor de Webhook (n8n / WhatsApp API fora do ar) durante agendamento público (`EC-MSG-02`):**
   - O agendamento já foi gravado com sucesso. O registro em `MensagemDisparo` fica com `status: 'FALHOU'` e a URL de fallback `wa.me` pronta para reenvio pela gestora, sem retornar erro `500` para a cliente que agendou (`RNF-REL-001`).
5. **Duplo clique no Fechamento de Comanda ou Pagamento de Saldo (`EC-FIN-01`):**
   - Duas requisições simultâneas batem em `/api/atendimentos/fechar` ou `/api/saldos/pagar`. O isolamento `Serializable` + checagem de estado dentro da transação garante que apenas a primeira comita e a segunda recebe erro de domínio (`400 Atendimento já finalizado` ou `400 Saldo insuficiente`), nunca duplicando comissão nem negativando saldo.
6. **Fechamento com Gorjeta + Parceria / Assistente (`EC-FIN-02`):**
   - Se o atendimento teve serviço de R$ 200,00 + gorjeta de R$ 30,00, as regras de rateio (A/B/C e taxa de assistente) aplicam-se sobre os R$ 200,00 do serviço, enquanto os R$ 30,00 de gorjeta vão 100% para o `SaldoProfissional.saldoAPagar` da executora principal (`BR-FIN-004`).

---

## 7. Fora de Escopo Atual (*Non-Goals*)

Para evitar deriva de escopo durante a implementação agêntica, **não** fazem parte desta versão:
- Split bancário automático em tempo real com adquirentes/bancos (o Fechou calcula, controla o ledger/saldos e registra o repasse, mas não executa TED/Pix bancário direto).
- Controle de estoque físico de produtos por grama/ml ou venda de varejo desvinculada de atendimento.
- Emissão de Nota Fiscal (NF-e / NFS-e).
- Conta autenticada com login/senha para a cliente final (`DEC-009` mantém agendamento sem senha).
- Gestão multi-unidades / franquias consolidando múltiplos `salonId` no mesmo painel.
