---
date: 2026-10-12
updated: 2026-10-19
type: note
tags: ["note", "legacy-import", "fechou", "product", "vision", "vigente"]
ai-first: true
project: "[[wiki/projects/Fechou|Fechou]]"
related-projects: ["[[wiki/projects/Fechou|Fechou]]"]
related-people: ["[[wiki/entities/Thyago|Thyago]]"]
source_snapshot: "[[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Product-Vision-Proposal - ab8eed5b]]"
source_path: 02-Projects/Fechou/Product/Product-Vision-Proposal.md
source_hash: ab8eed5babe1969299668556d56f27de347c415236a02a7fb97a10383743a947
freshness: snapshot
legacy_type: proposal
legacy_status: proposed
legacy_source_date: '2026-07-28'
title: Fechou - Product Vision Proposal
aliases: ["Fechou - Product Vision Proposal", "Visao de Produto Fechou"]
knowledge_kind: decision
area: product
created: 2026-07-21
source_of_truth: true
migration_status: migrated-historical
---

## For future agent
This note contains the approved Product Vision of [[wiki/projects/Fechou|Fechou]] consolidated by [[wiki/entities/Thyago|Thyago]] on 2026-10-19 (`DEC-025`), structured around three integrated pillars: (1) Frictionless Scheduling for Client & Professional, (2) Deterministic Commission Closing/Payouts + Daily & Monthly Financial Control for the Salon Manager, and (3) Active CRM with Event Hooks, Promotional Campaigns and Smart Client Retention. The original 2026-07-28 historical snapshot is preserved unchanged in the bottom section. For executable functional and non-functional requirements, read [[wiki/projects/Fechou/Product/Fechou - PRD|Fechou - PRD]].

# Fechou - Visão de Produto Consolidada (2026-10-19)

> **Objetivo deste documento:** Definir a Visão Estratégica Oficial do produto **Fechou** aprovada em 2026-10-19 ([[wiki/decisions/Fechou - DEC-025 - CRM Ativo, Hooks de Comunicacao e Regras de Gorjeta e Taxa Bruta|DEC-025]]), unindo os três pilares de valor do sistema e preservando o snapshot histórico de 2026-07-28 para rastreabilidade.

---

## 1. Declaração de Visão Consolidada (2026-10-19)

**O Fechou é a plataforma operacional e financeira completa para salões de beleza que conecta, em um único fluxo contínuo: (1) agendamento fluido para a cliente e para a profissional, (2) fechamento de comanda, cálculo/repasse exato de comissões e controle financeiro do dia e do mês para a gestora, e (3) CRM ativo com automação de mensagens por gatilhos de agenda, campanhas promocionais e retenção inteligente de clientes inativas.**

---

## 2. Os 3 Pilares do Produto (Aprovados em `DEC-025`)

| Pilar | Foco Central | Entrega de Valor |
| :--- | :--- | :--- |
| **1. Agendamento (Cliente & Profissional)** | Reserva sem atrito e autonomia operacional | A cliente agenda e reagenda sem criar senha via Link Master do salão ou Link Pessoal da profissional (`DEC-022`). A profissional gerencia sua agenda, bloqueia horários e fecha suas próprias comandas (`DEC-021`). |
| **2. Fechamento, Repasse e Financeiro (Dia & Mês)** | Trilha contábil exata entre atendimento e caixa | Cada atendimento concluído aciona o Motor de Comissões (Modelos A, B, C, parceria, assistente, sublocada, sobre valor bruto e gorjeta 100% da executora), gera lançamento imutável no Ledger, alimenta o saldo da profissional para repasse e entrega à gestora a visão do **Dia** (caixa diário) e do **Mês** (DRE, comissões e lucro). |
| **3. CRM Ativo, Hooks e Retenção Inteligente** | Recorrência de receita e comunicação automatizada | Gatilhos automáticos (`hooks`) disparam mensagens de confirmação, lembrete, alteração e pós-atendimento. O CRM monitora o ciclo de retorno de cada cliente (média histórica ou padrão de 60 dias), monta a fila de reativação de clientes sumidas e permite disparo de promoções com trava anti-spam. |

---

## Historical source content (Snapshot original de 2026-07-28)

> Proposta para discussao. Nada neste documento esta aprovado como regra, compromisso de roadmap ou decisao arquitetural.

## Visao candidata

**Transformar cada atendimento em uma operacao financeira rastreavel, conectando agenda, execucao, recebimento, comissao e repasse.**

Essa formulacao amplia o nucleo ja observavel do produto sem presumir novas regras. A tese candidata e que a unidade de valor da Fechou nao e apenas o agendamento nem um dashboard financeiro isolado, mas a trilha verificavel entre o compromisso com a cliente e a liquidacao das obrigacoes geradas pelo atendimento.

## Resultado candidato

A gestora consegue responder, com evidencias conectadas: o que foi agendado, o que foi executado, quanto foi recebido, como o valor foi dividido, quanto ainda e devido e quando houve repasse. A profissional acessa apenas a parcela de informacao e acao que vier a ser explicitamente definida para seu papel.

## Publicos e necessidades candidatas

Estas definicoes orientam discovery e ainda precisam de validacao com usuarios.

| Publico | Papel no produto | Necessidade central |
| --- | --- | --- |
| Gestora ou proprietaria de salao pequeno ou medio | Usuario administrativo primario | Coordenar agenda e cadastros, fechar atendimentos, compreender resultados e quitar saldos sem calculos paralelos. |
| Profissional comissionada | Usuario autenticado do portal | Consultar agenda, historico executado, perfil e saldo individual e operar sua propria agenda/comanda conforme permissoes aprovadas (`DEC-021`). |
| Profissional sublocada | Participante operacional e financeira | Ter seus atendimentos e efeitos financeiros tratados conforme o vinculo configurado. |
| Cliente do salao | Usuario do agendamento publico, sem conta | Encontrar disponibilidade e reservar com poucos dados e baixa friccao. |

Redes multi-salao, cliente autenticado e outros modelos de operacao nao fazem parte do escopo atual validado.

### Jobs to be done candidatos

**Gestora**

- Quando organizo o dia do salao, quero ver e alterar a agenda em um unico lugar para reduzir conflitos e consultas manuais.
- Quando um atendimento termina, quero registrar o recebimento e aplicar as regras configuradas para saber quanto pertence ao salao e quanto e devido a cada profissional.
- Quando pago uma profissional, quero registrar o repasse e atualizar seu saldo para manter uma referencia financeira compartilhada.
- Quando configuro a operacao, quero cadastrar uma vez profissionais, servicos, adicionais e reguas para evitar recalculos recorrentes.

**Profissional**

- Quando planejo meu dia, quero consultar meus proprios atendimentos para saber quem atenderei, quando e qual servico foi reservado.
- Quando acompanho meu trabalho, quero consultar meu historico executado e meu saldo individual para reduzir dependencias da gestora.

**Cliente**

- Quando quero reservar um servico, quero escolher profissional, servico, adicionais e horario sem criar uma conta.

## Proposta de valor candidata

- **Para a gestora:** operacao diaria e efeitos financeiros conectados, com calculo parametrizado de comissoes e visibilidade de saldos.
- **Para a profissional:** acesso individual a informacoes e acoes autorizadas pelo salao, dentro do proprio tenant.
- **Para a cliente:** agendamento publico de baixa friccao pelo link do salao.

## Capacidades

### Operacao do atendimento

- Planejar e consultar agenda interna e publica.
- Registrar mudancas do ciclo de vida do agendamento.
- Conectar servico, adicionais, cliente e profissionais ao atendimento.
- Fechar o atendimento sem perder a relacao com sua origem operacional.

### Verdade financeira

- Calcular e registrar as distribuicoes financeiras por item.
- Preservar pagamento, comissoes, ledger, saldo e repasse como eventos relacionados.
- Permitir conciliacao e auditoria do caminho entre valor cobrado e valor distribuido.
- Tratar idempotencia, atomicidade, arredondamento e imutabilidade como requisitos a decidir e testar, nao como promessas implicitas.

### Coordenacao do salao

- Dar visibilidade operacional a gestora sobre agenda, capacidade, status e pendencias.
- Separar papeis e tenants de forma verificavel.
- Reduzir consultas manuais entre gestora e profissionais, respeitando permissoes definidas.

### Relacionamento com clientes

- Manter cadastro e historico ligados aos atendimentos.
- Sustentar agendamento publico com baixa friccao.
- Avaliar confirmacoes, lembretes e reativacao como oportunidades; canais, consentimento e regras permanecem pendentes.

## Hipoteses a validar

- Uma trilha financeira rastreavel reduz divergencias de comissao e tempo de conciliacao.
- Visibilidade individual reduz interrupcoes da gestora sem expor dados de outras profissionais.
- Historico conectado a agenda melhora a capacidade de relacionamento com clientes.
- O atendimento e uma unidade de navegacao e auditoria compreensivel para o publico-alvo.

## Decisoes pendentes de produto

- Quais eventos compoem a trilha oficial de um atendimento e quais podem ser corrigidos ou estornados.
- Qual nivel de detalhe financeiro cada papel pode consultar.
- Quais metricas demonstram reducao de trabalho manual, divergencias e tempo de repasse.
- Quais oportunidades entram em discovery antes de qualquer compromisso de roadmap.

## Metodo sugerido, nao aprovado

Organizar discovery com uma [Opportunity Solution Tree](https://www.producttalk.org/2016/08/opportunity-solution-tree/) pode ligar um resultado mensuravel a oportunidades e experimentos sem tratar solucoes como requisitos antecipados.

Evidência preservada: [[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Product-Vision-Proposal - ab8eed5b|Fonte local integral]]. O registro original mantém data, autoria e limites históricos.
