---
date: 2026-10-12
updated: 2026-10-19
type: note
tags: ["note", "legacy-import", "fechou", "business-rules", "domain", "dec-024", "dec-025"]
ai-first: true
project: "[[wiki/projects/Fechou|Fechou]]"
related-projects: ["[[wiki/projects/Fechou|Fechou]]"]
related-people: ["[[wiki/entities/Thyago|Thyago]]"]
source_snapshot: "[[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Business-Rules - b858d8ae]]"
source_path: 02-Projects/Fechou/Product/Business-Rules.md
source_hash: b858d8aecc8769f5f254000f7e598b31cdc753e7612287a7ea0b971939d002a5
freshness: snapshot
legacy_type: reference
legacy_status: current
legacy_source_date: '2026-07-21'
title: Fechou - Business Rules
aliases: ["Fechou - Business Rules", "Regras de Negocio Fechou"]
knowledge_kind: fact
area: domain
created: 2026-07-21
source_of_truth: true
migration_status: migrated-historical
---

## For future agent
This note is the canonical catalog of functional Business Rules (`BR-*`) for [[wiki/projects/Fechou|Fechou]]. On 2026-10-19, it was reconciled and expanded by [[wiki/entities/Thyago|Thyago]] via [[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]] and [[wiki/decisions/Fechou - DEC-025 - CRM Ativo, Hooks de Comunicacao e Regras de Gorjeta e Taxa Bruta|DEC-025]] across the 6 business subdomains (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao`). Read sections 1 to 3 first; the original 2026-07-21 snapshot is preserved below for historical provenance.

# Fechou - Business Rules

> **Objetivo deste documento:** Definir e catalogar com IDs estáveis (`BR-*`) todas as regras de negócio funcionais do **Fechou**, mapeadas para os 6 subdomínios da arquitetura modular ([[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]] e [[wiki/decisions/Fechou - DEC-025 - CRM Ativo, Hooks de Comunicacao e Regras de Gorjeta e Taxa Bruta|DEC-025]]), servindo de contrato para o PRD, casos de uso, domínio puro e suíte de testes.

---

## 1. Reconciliação e Novas Regras Aprovadas (2026-10-19)

### 1.1. Regras Atualizadas por Decisões (`DEC-021`, `DEC-022`, `DEC-023`, `DEC-025`)

- **`BR-AUT-003` e `BR-AUT-004` (Atualizadas pela `DEC-021`):**
  - O Portal Profissional deixou de ser exclusivamente consultivo (`DEC-019` superada pela `DEC-021`).
  - Além das leituras dedicadas (`GET /api/profissional/me`, `agenda`, `servicos`), o papel `profissional` possui **autonomia operacional e financeira estritamente limitada ao seu próprio `profissionalId` e `salonId`** para:
    1. Fechar comanda e registrar pagamento de seus próprios atendimentos (`POST /api/atendimentos/fechar`).
    2. Cancelar agendamentos da sua própria agenda (`PUT /api/agenda/cancelar` / `POST /api/agenda/[id]/cancelar`).
    3. Cadastrar bloqueios de horário na sua própria agenda (`POST /api/profissional/bloqueio` / `POST /api/agenda/bloqueio`).
  - Permanecem exclusivos da `gestor`: cadastros de catálogo, configurações do salão, reagendamento administrativo, marcação de `no-show`, visualização do financeiro geral (dia/mês), campanhas de CRM e repasse de saldos (`POST /api/saldos/pagar`).
- **`BR-AUT-006` (Atualizada pela `DEC-023`):**
  - O onboarding de profissional ocorre via emissão de convite temporário pela gestora (`POST /api/profissionais/convite`) e criação de senha própria pela profissional em `/aceitar-convite` (`GET/POST /api/auth/aceitar-convite`).
  - Tokens de convite devem ter propósito isolado (`purpose: 'invite'`) e não podem autenticar sessões se a profissional estiver inativa (`ativo = false`).
- **`BR-AGE-001` e `BR-CLI-001` (Ampliadas pela `DEC-022`):**
  - O agendamento público (`/[slug]/agendar`) opera em dois modos: **Link Master do Salão** (`/[slug]/agendar`) e **Link Pessoal da Profissional** (`/[slug]/agendar?profissional=[id]`), calculando a disponibilidade com base na soma da duração do serviço principal + adicionais e respeitando agendamentos e bloqueios pessoais.
- **`BR-COM-012` (Nova em `DEC-025` - Comissão sobre Valor Bruto):**
  - As comissões são calculadas sobre o **valor bruto do serviço** (`valorBase`), sem descontar taxas de maquininha de cartão da profissional no MVP. O módulo legado `src/lib/calcFatias.ts` é depreciado e removido.
- **`BR-FIN-004` (Definida em `DEC-025` - Destinação de Gorjeta):**
  - **100% do valor de `valorGorjeta`** informado no fechamento da comanda pertence à profissional executora principal, sendo creditado integralmente em seu `SaldoProfissional.saldoAPagar` e registrado no livro-razão (`Ledger`) apenas como valor de passagem auditável, sem retenção pelo salão.
- **`BR-FIN-008` (Definida em `DEC-002` e `DEC-025` - Imutabilidade e Estorno):**
  - Nenhuma transação financeira (`Ledger`) pode sofrer `DELETE` físico. Correções ocorrem exclusivamente por lançamento de estorno compensatório (`estornoDeId`) com reversão atômica do `SaldoProfissional.saldoAPagar` quando aplicável.
- **`BR-FIN-009` (Nova em `DEC-025` - Visão Financeira Dupla: Dia e Mês):**
  - O sistema provê para a gestora duas visões financeiras complementares:
    1. **Visão do Dia (Operacional / Caixa Diário):** Entradas do dia por método de pagamento (`Pix`, `Credito`, `Debito`, `Dinheiro`), saídas/despesas do dia, repasses pagos no dia, comandas concluídas hoje e conferência de caixa (`POST /api/financeiro/fechamento-caixa`).
    2. **Visão do Mês (Gerencial / DRE Mensal):** Faturamento bruto mensal, total de comissões geradas no mês, repasses liquidados vs. saldos pendentes a pagar às profissionais, despesas fixas/variáveis e lucro líquido do salão.

---

### 1.2. Novas Regras de CRM Ativo e Retenção Inteligente (`BR-CRM-*`, `DEC-025`)

- **`BR-CRM-001` - Ciclo de Retorno Inteligente com Fallback:**
  - Para cada cliente ativa do salão, o sistema calcula o **Ciclo Esperado de Retorno (em dias)**:
    - Se a cliente possuir **$\ge 2$ atendimentos concluídos** (`status = 'finalizado'`), o ciclo esperado é a **média aritmética em dias dos intervalos entre suas visitas concluídas** (com limites mínimo de 7 dias e máximo de 180 dias para evitar distorções de outliers).
    - Se a cliente possuir **$< 2$ atendimentos concluídos**, o ciclo esperado assume o **prazo padrão configurável pelo salão** (default: **60 dias / 2 meses**).
- **`BR-CRM-002` - Elegibilidade para Reativação (Cliente Sumida):**
  - Uma cliente ativa é classificada como **Elegível para Reativação** quando `diasDesdeUltimaVisitaConcluida >= cicloEsperadoRetornoDias` e ela não viola nenhuma trava de `BR-CRM-004`.
- **`BR-CRM-003` - Autonomia Híbrida de Reativação:**
  - O CRM gera diariamente a fila **"Clientes para Reativar"** com a mensagem personalizada pré-montada para aprovação/disparo de 1 clique ou em lote pela gestora, permitindo ao salão habilitar a flag de **disparo 100% automático** via webhook quando a cliente atingir a data de reativação.
- **`BR-CRM-004` - Trava Anti-Spam e Casos de Borda de Elegibilidade:**
  - É **proibido** enfileirar ou disparar mensagem de **reativação** ou **campanha promocional** para uma cliente se qualquer uma das condições abaixo for verdadeira:
    1. A cliente já possui um **agendamento futuro ativo** (`status IN ('agendado', 'em_atendimento')` com `dataHora >= agora`);
    2. A cliente já recebeu qualquer mensagem de reativação ou promoção nos últimos **15 dias** (*cooldown* promocional configurável por salão);
    3. A cliente está marcada com `optOutComunicacao = true`, `ativo = false` ou não possui telefone válido.

---

### 1.3. Novas Regras de Comunicação e Hooks de Eventos (`BR-MSG-*`, `DEC-025`)

- **`BR-MSG-001` - Gatilhos Operacionais da Agenda (4 Hooks Transacionais):**
  - O módulo `comunicacao` reage a 4 eventos operacionais do atendimento para notificar a cliente:
    1. `agendamento.criado`: Disparo imediato com confirmação de data/hora, serviço, profissional, valor estimado e link direto de reagendamento (`/[slug]/reagendar/[id]`).
    2. `agendamento.lembrete`: Disparo pré-atendimento (janela configurável, padrão `24h` antes) para agendamentos que seguem `agendado`.
    3. `agendamento.alterado`: Disparo imediato quando o agendamento é `reagendado` (nova data/hora) ou `cancelado`.
    4. `atendimento.concluido`: Disparo pós-atendimento no fechamento da comanda com agradecimento e resumo do serviço realizado.
  - *Nota de borda:* Gatilhos transacionais (`BR-MSG-001`) **não** sofrem bloqueio pelo *cooldown* promocional de 15 dias (`BR-CRM-004`), pois são comunicações operacionais solicitadas pela própria jornada de agendamento.
- **`BR-MSG-002` - Campanhas de Promoção e Disparo Direto do CRM:**
  - A gestora pode: (a) disparar mensagem individual para uma cliente a partir da tela de CRM e (b) criar campanhas promocionais segmentadas (ex.: todas as clientes ativas ou clientes de determinado serviço), que respeitam obrigatoriamente a trava anti-spam `BR-CRM-004`.
- **`BR-MSG-003` - Outbox Auditável e Idempotência de Disparo:**
  - Todo disparo gera um registro persistido (`MensagemDisparo`) no banco de dados contendo `salonId`, `clienteId`, `agendamentoId` (opcional), `tipo` (`CONFIRMACAO`, `LEMBRETE`, `ALTERACAO`, `POS_ATENDIMENTO`, `REATIVACAO`, `PROMOCAO`, `DIRETA`), `canal` (`WEBHOOK` ou `WHATSAPP_LINK`), `conteudo`, `status` (`PENDENTE`, `ENVIADO`, `FALHOU`, `BLOQUEADO_REGRA`) e `chaveIdempotencia` única por evento para impedir disparos duplicados em caso de retry.
- **`BR-MSG-004` - Adaptador de Webhook Plugável e Fallback `wa.me`:**
  - O módulo `comunicacao` envia os payloads via `HttpWebhookMessagingGateway` (compatível com n8n, Evolution API, Z-API, WhatsApp Cloud API) e sempre gera o link `https://wa.me/<telefone>?text=<mensagem_encoded>` para operação manual/assistida de 1 clique quando o salão não tiver webhook ativo ou quando o webhook falhar.

---

## 2. Mapeamento das Regras `BR-*` para os 6 Módulos (`DEC-024` + `DEC-025`)

| Subdomínio (`src/modules/*`) | Regras de Negócio Sob Sua Responsabilidade | Camada Principal de Aplicação |
| :--- | :--- | :--- |
| **`identidade`** | `BR-TEN-001`, `BR-AUT-001` a `BR-AUT-006`, `BR-ONB-001` | `middleware.ts` + `identidade/domain` + `identidade/application` |
| **`catalogo`** | `BR-TEN-002` (vínculos de upsell/réguas), `BR-CAD-001` a `BR-CAD-005`, `BR-COM-010` (soma A+B+C = 100%) | `catalogo/domain` + `catalogo/infrastructure` |
| **`clientes`** | `BR-CLI-001` a `BR-CLI-005`, `BR-CRM-001` a `BR-CRM-004` | `clientes/domain` (`RetentionPolicy`) + `clientes/application` + `clientes/infrastructure` |
| **`agenda`** | `BR-AGE-001` a `BR-AGE-007`, `BR-PRO-001` a `BR-PRO-005` | `agenda/domain` (`DisponibilidadeEngine`, `AgendamentoStatus`) + `agenda/infrastructure` (`Serializable`) |
| **`financeiro`** | `BR-AGE-008`, `BR-AGE-009`, `BR-COM-001` a `BR-COM-012`, `BR-FIN-001` a `BR-FIN-009` | `financeiro/domain` (`ComissionEngine`) + `financeiro/infrastructure` (`Serializable`) |
| **`comunicacao`** | `BR-MSG-001` a `BR-MSG-004`, aplicação de `BR-CRM-004` no envio | `comunicacao/domain` (`MessagePolicy`, `TemplateRenderer`) + `comunicacao/application` + `comunicacao/infrastructure` (`WebhookAdapter`) |

---

## 3. Historical source content (Snapshot original de 2026-07-21)

IDs sao estaveis e devem ser citados em testes, APIs e decisoes. Este documento registra regras observadas ou historicamente aprovadas; lacunas aparecem como pendencias, nao como comportamento implicito.

## Tenancy e acesso

- **BR-TEN-001 - Salao como tenant.** Cada operacao autenticada pertence a um `Salon`; dados operacionais devem ser filtrados pelo `salonId` da sessao.
- **BR-TEN-002 - IDs relacionados.** Receber um ID valido nao basta: entidades relacionadas devem pertencer ao mesmo salao da sessao antes de leitura ou escrita.
- **BR-AUT-001 - Papeis.** A sessao reconhece os papeis `gestor` e `profissional`; uma sessao profissional deve carregar `profissionalId` coerente.
- **BR-AUT-002 - Allowlist.** Metodo e caminho precisam estar explicitamente autorizados para o papel; rotas desconhecidas sao negadas.
- **BR-AUT-003 - Escopo da gestora.** Somente o papel `gestor` acessa superficies administrativas e mutacoes de agenda, cadastros, fechamento e repasse atualmente autorizadas. *(Nota 2026-10-19: ver reconciliação DEC-021 acima para fechamento, cancelamento e bloqueio no escopo individual da profissional).*
- **BR-AUT-004 - Portal consultivo.** O papel `profissional` acessa apenas paginas sob `/profissional` e os GETs dedicados de agenda, perfil/resumo e servicos. Nao pode executar mutacoes operacionais ou financeiras. *(Nota 2026-10-19: superada pela DEC-021 quanto a fechar comanda própria, cancelar agendamento próprio e bloquear agenda própria).*
- **BR-AUT-005 - Escopo individual.** As consultas profissionais combinam `salonId` e `profissionalId`; profissional inativa ou nao encontrada nao recebe os dados dedicados.
- **BR-AUT-006 - Criacao de acesso.** A gestora pode criar credencial vinculada a uma profissional do salao. Convite, recuperacao, suspensao, revogacao e multiplos vinculos nao possuem regra aprovada. *(Nota 2026-10-19: fluxo de convite aprovado pela DEC-023).*

## Agenda e atendimento

- **BR-AGE-001 - Composicao.** Um agendamento referencia cliente, profissional, servico, data/hora e pode incluir adicionais.
- **BR-AGE-002 - Disponibilidade.** A duracao do servico e dos adicionais participa do calculo de ocupacao dentro do horario configurado do salao.
- **BR-AGE-003 - Reserva concorrente.** Criacao interna e publica verificam sobreposicao na transacao de gravacao com isolamento serializavel.
- **BR-AGE-004 - Horario civil.** `dataHora` representa o horario de parede do salao codificado em componentes UTC; consultas diarias usam o intervalo semiaberto entre dois `00:00` nessa convencao.
- **BR-AGE-005 - Limite de timezone.** A convencao atual nao equivale a timezone configuravel por salao. Timezones reais e horarios especiais permanecem pendentes.
- **BR-AGE-006 - Ciclo de vida.** O fluxo reconhece estados operacionais normalizados, incluindo agendado, em atendimento, finalizado, cancelado e nao compareceu; transicoes permitidas devem seguir as validacoes do fluxo responsavel.
- **BR-AGE-007 - Reagendamento.** Reagendar altera data/hora somente depois de validar disponibilidade para a mesma profissional e duracao aplicavel.
- **BR-AGE-008 - Fechamento.** Apenas atendimento elegivel pode ser fechado; o fechamento registra o pagamento e os efeitos financeiros relacionados e o marca como finalizado.
- **BR-AGE-009 - Concorrencia pendente.** O comportamento pretendido e um unico fechamento por atendimento, mas a garantia sob requisicoes concorrentes ainda precisa ser comprovada; nao presumir idempotencia.

## Agendamento publico e clientes

- **BR-CLI-001 - Sem conta de cliente.** O agendamento publico solicita nome e telefone/WhatsApp, sem login ou senha do cliente.
- **BR-CLI-002 - Identificacao no salao.** O fluxo publico procura cliente pelo telefone dentro do salao; reutiliza o registro encontrado ou cria um novo.
- **BR-CLI-003 - Limite de identidade.** Normalizacao de telefone e resolucao de duplicidades nao possuem politica aprovada.
- **BR-CLI-004 - Historico.** O historico do cliente deriva de seus atendimentos no salao e e superficie administrativa.
- **BR-CLI-005 - Inativacao.** Cliente inativo deixa de aparecer nas listagens ativas, preservando referencias historicas.

## Servicos, adicionais e profissionais

- **BR-CAD-001 - Servico.** Servico ativo possui nome, preco base e duracao e pode ter reguas de comissao e adicionais vinculados.
- **BR-CAD-002 - Adicional.** Adicional ativo possui preco, duracao e modo de comissao; pode ser vinculado a servicos.
- **BR-CAD-003 - Vinculo profissional.** O calculo distingue ao menos profissionais comissionadas e sublocadas conforme a configuracao vigente.
- **BR-CAD-004 - Soft delete.** Profissionais, servicos, adicionais e clientes sao inativados por `ativo = false`; referencias historicas permanecem.
- **BR-CAD-005 - Configuracao por salao.** Percentuais, precos, duracoes e valores de negocio pertencem a configuracao, nao devem ser impostos como literais globais.

## Comissoes

- **BR-COM-001 - Calculo por item.** Comissoes sao calculadas para o servico e para cada adicional elegivel, nao apenas sobre o total agregado.
- **BR-COM-002 - Regua completa.** A regua selecionada fornece as fatias A, B e C do item; desconto nao deve diluir percentuais de forma implicita.
- **BR-COM-003 - Fatias.** A representa o salao, B o produto/insumo e C a execucao, conforme o [Glossary](../Glossary.md).
- **BR-COM-004 - Produto do salao.** Quando nao ha fornecedora profissional, a fatia B e atribuida ao salao.
- **BR-COM-005 - Mesma beneficiaria.** Quando fornecedora e executante sao a mesma profissional, seus valores podem ser consolidados para o credito profissional sem perder a origem calculada.
- **BR-COM-006 - Sublocada.** No comportamento vigente, atendimento de profissional sublocada configurada para gerar financeiro atribui o valor aplicavel a profissional, sem rateio ordinario do salao.
- **BR-COM-007 - Modos do adicional.** Adicional pode herdar a regua do servico, usar regua percentual propria ou creditar valor fixo, conforme sua configuracao.
- **BR-COM-008 - Beneficiarios dinamicos.** Cada comissao persiste N beneficiarios com tipo, valor e profissional opcional; o schema nao limita a tres linhas.
- **BR-COM-009 - Snapshot.** O fechamento persiste nome da regua, valor do item e beneficiarios calculados para preservar o resultado historico.
- **BR-COM-010 - Consistencia da regua.** A politica de validacao da soma das fatias precisa permanecer explicita no fluxo; nao inferir que o banco a garante.
- **BR-COM-011 - Arredondamento.** Calculos monetarios sao materializados com duas casas nos resultados do motor; politica completa de residuos e reconciliacao ainda precisa de decisao formal.

## Pagamento, ledger, saldo e repasse

- **BR-FIN-001 - Efeitos do fechamento.** Fechar persiste pagamento, comissoes/beneficiarios, movimentos de ledger e atualizacoes de saldo relacionados ao atendimento.
- **BR-FIN-002 - Forma unica atual.** O fluxo atual cria um pagamento por fechamento, ainda que a relacao de schema seja 1:N.
- **BR-FIN-003 - Formas registradas.** A forma de pagamento e informada no fechamento; integracao com adquirentes nao esta implementada.
- **BR-FIN-004 - Gorjeta.** O schema separa `valorGorjeta`, mas distribuicao e experiencia de gorjeta nao possuem regra aprovada; disponibilidade de coluna nao autoriza comportamento. *(Nota 2026-10-19: definida pela DEC-025 como 100% da executora principal).*
- **BR-FIN-005 - Saldo individual.** Creditos de profissional aumentam seu saldo a pagar; o saldo e individual e pertence ao salao indicado no registro.
- **BR-FIN-006 - Repasse pela gestora.** O registro de pagamento de saldo e mutacao exclusiva da gestora e reduz o saldo profissional conforme o fluxo implementado.
- **BR-FIN-007 - Concorrencia do repasse pendente.** Saldo nao deve ficar negativo, mas a atomicidade sob requisicoes concorrentes ainda precisa de comprovacao.
- **BR-FIN-008 - Correcoes e estornos pendentes.** Nao ha regra aprovada para editar, estornar ou corrigir efeitos financeiros ja materializados. *(Nota 2026-10-19: definida via estorno compensatório append-only).*

## Portal profissional

- **BR-PRO-001 - Agenda consultiva.** A profissional pode consultar seus agendamentos por dia ou intervalo de ate 366 dias.
- **BR-PRO-002 - Dados exibidos.** A agenda dedicada atualmente retorna horario, data, cliente e telefone, servico, adicionais, preco e status do proprio atendimento.
- **BR-PRO-003 - Perfil e resumo.** O portal consulta dados do vinculo, salao, contagens de atendimentos, saldo e servicos derivados de atendimentos finalizados.
- **BR-PRO-004 - Servicos executados.** A lista individual deriva de servicos ativos que a profissional ja executou em atendimentos finalizados; nao e um cadastro de habilitacoes.
- **BR-PRO-005 - Sem poderes implicitos.** Visibilidade atual nao autoriza confirmar, iniciar, concluir, cancelar, reagendar, fechar, editar cliente ou movimentar saldo. *(Nota 2026-10-19: a DEC-021 concedeu poderes explícitos de fechar comanda própria, cancelar agendamento próprio e bloquear agenda própria).*
- **BR-PRO-006 - Evolucao pendente.** Qualquer ampliacao de dados, acoes, notificacoes ou ciclo de conta exige decisao aprovada, criterios de tenant e testes de autorizacao.

## Onboarding

- **BR-ONB-001 - Configuracao inicial.** O onboarding orienta a gestora a criar profissional, servico e regua para tornar o salao operacional.

Evidência preservada: [[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Business-Rules - b858d8ae|Fonte local integral]]. O registro original mantém data, autoria e limites históricos.
