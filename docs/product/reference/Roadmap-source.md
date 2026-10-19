---
date: 2026-10-12
updated: 2026-10-19
type: note
tags: ["note", "legacy-import", "fechou", "roadmap", "outcomes"]
ai-first: true
project: "[[wiki/projects/Fechou|Fechou]]"
related-projects: ["[[wiki/projects/Fechou|Fechou]]"]
related-people: ["[[wiki/entities/Thyago|Thyago]]"]
source_snapshot: "[[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Roadmap - cf8bc9f8]]"
source_path: 02-Projects/Fechou/Product/Roadmap.md
source_hash: cf8bc9f8b498a4bc1610e7d76fa22afff0960e4dea3d2b5bd03390447fa6f4a7
freshness: snapshot
legacy_type: roadmap
legacy_status: current
legacy_source_date: '2026-07-28'
title: Fechou - Roadmap
aliases: ["Fechou - Roadmap", "Roadmap Fechou"]
knowledge_kind: hypothesis
area: product
created: 2026-07-21
source_of_truth: true
migration_status: migrated-historical
---

## For future agent
This note defines the outcome-oriented product roadmap for [[wiki/projects/Fechou|Fechou]]. On 2026-10-19, it was reviewed alongside the architectural decision [[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]] and the technical decisions `DEC-021`, `DEC-022`, and `DEC-023` in `file://docs/Decisions.md`. Note that while the historical 2026-07-28 text below mentions a purely consultative professional portal, `DEC-021` subsequently approved scoped operational/financial autonomy for the professional role (closing own attendance, cancelling own appointment, and blocking own schedule).

# Fechou - Roadmap

> **Objetivo deste documento:** Organizar a direção estratégica de produto do **Fechou** por resultados esperados (*outcomes*), evidências de validação e métricas candidatas, sem prometer datas fixas ou tratar hipóteses de discovery como escopo comprometido.

---

## Nota de Reconciliação (2026-10-19)

1. **Padrão Organizacional (`DEC-024`):** O outcome *"Agora: tornar o core confiável"* é sustentado tecnicamente pela migração para **Monolito Modular com Camadas Clean/Hexagonal por Subdomínio** ([[wiki/decisions/Fechou - DEC-024 - Arquitetura de Monolito Modular com Clean-Hexagonal por Subdominio|DEC-024]]), cujas ondas de execução estão em `file://docs/TAREFAS.md`.
2. **Autonomia do Portal Profissional (`DEC-021` a `DEC-023`):** Em relação ao snapshot histórico abaixo, já foram aprovadas as decisões técnicas de autonomia escopada do portal profissional (`DEC-021`: fechar comanda própria, cancelar agendamento próprio e criar bloqueio próprio), Link Master vs. Link Pessoal (`DEC-022`) e Onboarding por Convite (`DEC-023`), registradas em `file://docs/Decisions.md`.

---

## Historical source content (Snapshot original de 2026-07-28)

## Como ler

Este roadmap organiza resultados, evidencias e lacunas. Nao e uma promessa de datas, versoes ou funcionalidades. Solucoes citadas sao opcoes de discovery ate que uma decisao seja aprovada e registrada em [Decisions](../../Decisions.md).

## Agora: tornar o core confiavel

**Outcome:** a gestora consegue operar agenda, fechamento e repasse sem risco conhecido de duplicacao financeira, saldo negativo ou vazamento entre saloes.

**Evidencias candidatas**

- Fechamento concorrente produz um unico conjunto coerente de efeitos financeiros.
- Repasse concorrente nao permite saldo negativo ou pagamento duplicado.
- Operacoes com IDs relacionados comprovam pertencimento ao mesmo `Salon`.
- Fluxo financeiro principal passa em integracao com PostgreSQL real.
- Existe processo reproduzivel de migrations e bootstrap para o PostgreSQL hospedado.

**Lacunas observadas**

- Idempotencia/serializacao do fechamento e atomicidade do repasse.
- Auditoria tenant em operacoes apontadas no [Current State](../../Current-State.md).
- Ausencia de migrations no snapshot e de teste integrado PostgreSQL.

## Agora: consolidar autonomia consultiva da profissional

**Outcome:** a profissional encontra suas informacoes individuais sem ampliar indevidamente sua permissao nem depender da gestora para consultas rotineiras.

**Evidencias candidatas**

- Reducao de perguntas a gestora sobre agenda e saldo.
- Nenhum acesso cruzado entre profissionais ou saloes nos testes de autorizacao.
- Profissionais inativas perdem acesso aos dados dedicados conforme o comportamento implementado.
- Uso recorrente das visoes de agenda, historico, servicos, perfil e saldo.

**Restricao vigente:** o portal permanece consultivo. Acoes sobre atendimentos, clientes ou dinheiro nao entram neste outcome sem decisao aprovada. *(Nota 2026-10-19: DEC-021 aprovou fechar comanda própria, cancelar agendamento próprio e bloquear agenda própria).*

## Proximo: reduzir trabalho manual e divergencias

**Outcome:** gestora e profissionais conciliam o ciclo do atendimento com menos controles paralelos.

**Oportunidades para discovery**

- Explicar a composicao de um fechamento e de um saldo sem expor dados indevidos.
- Tratar correcao, estorno e auditoria de eventos financeiros.
- Melhorar a consulta do historico do cliente e a busca operacional.
- Avaliar pagamentos mistos e gorjeta com regras explicitamente aprovadas.

**Criterio de passagem:** problema medido, regra de dominio definida, impacto tenant e financeiro avaliado e teste de risco desenhado antes da solucao.

## Depois: melhorar comparecimento e recorrencia

**Outcome:** mais agendamentos validos chegam ao atendimento e mais clientes retornam sem aumentar o trabalho manual da gestora.

**Oportunidades para discovery**

- Confirmacoes e lembretes com canal, consentimento e politica de envio definidos.
- Lista de espera, recorrencia e reativacao de clientes.
- Normalizacao de telefone e tratamento de identidade do cliente dentro do salao.
- Timezone por salao e horarios especiais.

Nenhum canal de notificacao, fornecedor ou politica de consentimento esta aprovado.

## Horizonte: ampliar decisao gerencial e modelos de operacao

**Outcome:** a gestora toma decisoes com indicadores confiaveis e o produto atende operacoes mais complexas sem comprometer a trilha financeira.

**Oportunidades para discovery**

- Indicadores de faturamento, ticket, ocupacao, no-show e desempenho com definicoes auditaveis.
- Exportacao e conciliacao externa.
- Pacotes, auxiliares, estoque, integracao de pagamentos e multi-salao.

Essas possibilidades nao sao escopo aprovado. Cada uma exige descoberta de demanda, modelo de dominio e decisao de produto/arquitetura.

## Criterios de priorizacao

1. Risco para dinheiro, isolamento tenant e integridade historica.
2. Frequencia e custo do trabalho manual no ciclo agenda-fechamento-repasse.
3. Evidencia de uso e de dor, nao apenas disponibilidade tecnica no schema.
4. Capacidade de medir o resultado antes de ampliar o escopo.
5. Reversibilidade da mudanca e custo operacional recorrente.

## Metricas candidatas

Estas metricas servem para orientar instrumentacao e validacao. Nao constituem metas aprovadas.

| Resultado a avaliar | Metrica candidata |
| --- | --- |
| Menos trabalho manual da gestora | Tempo mediano entre termino e fechamento; minutos semanais em conciliacao; numero de ajustes fora do sistema. |
| Maior rastreabilidade financeira | Percentual de atendimentos finalizados com pagamento, comissoes e ledger conciliados; divergencias de comissao por periodo. |
| Repasses mais previsiveis | Tempo entre geracao do saldo e repasse; saldos vencidos segundo uma politica ainda a definir. |
| Agenda mais confiavel | Conflitos de horario confirmados; taxa de cancelamento e no-show; ocupacao de horarios disponiveis. |
| Autonomia consultiva da profissional | Profissionais com acesso ativo; uso semanal do portal; consultas a agenda e saldo; interrupcoes da gestora sobre essas informacoes. |
| Agendamento publico eficaz | Inicio para conclusao; taxa de conclusao; recorrencia identificada pelo telefone dentro do salao. |

## Fora de compromisso

- Datas e numeros de versao futuros.
- Portal profissional transacional. *(Nota 2026-10-19: escopo individual aprovado na DEC-021).*
- Supabase Auth, Storage, Realtime ou RLS.
- Notificacoes, pagamentos integrados, estoque, cliente autenticado e multi-salao.

Evidência preservada: [[raw/legacy/projects/Fechou/Product/Fonte - Fechou - Roadmap - cf8bc9f8|Fonte local integral]]. O registro original mantém data, autoria e limites históricos.
