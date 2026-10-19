---
tags: [fechou, raw-context, decisions-resolved, open-questions]
created: 2026-07-21
updated: 2026-10-19
status: vigente
---

# RAW-CONTEXT.md — Dúvidas Resolvidas (`DEC-025`) e Itens de Infraestrutura Futura

> **Objetivo deste documento:** Registrar o desfecho das dúvidas de produto que estavam abertas até 2026-10-19 (resolvidas na [`DEC-025`](adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md)) e manter estacionados apenas itens de evolução futura pós-MVP.

---

## 1. Dúvidas de Produto Resolvidas em 2026-10-19 (`DEC-025` — Não Reabrir)

| Tema | Resolução Oficial Aprovada por Thyago (`DEC-025`) | Impacto Técnico |
| :--- | :--- | :--- |
| **1. Taxas de Maquininha (`calcFatias.ts` vs `ComissionEngine`)** | **Resolvido:** A comissão é calculada sobre o **valor bruto do serviço** (`BR-COM-012`), sem descontar taxa de maquininha da profissional no MVP. | Deletar o arquivo morto `src/lib/calcFatias.ts` e `src/__tests__/calcFatias.test.ts` no `WP-001`. |
| **2. Destinação de Gorjeta (`gorjeta`)** | **Resolvido:** **100% da gorjeta** pertence à profissional executora principal (`BR-FIN-004`), sendo creditada no `SaldoProfissional` e transitando na `Transacao` apenas como passagem auditável. | Atualizar o fechamento de comanda (`WP-001` e `WP-003`) para somar `gorjeta` ao incremento do `SaldoProfissional`. |
| **3. CRM Ativo, Hooks de Mensagem e Reativação (2 meses)** | **Resolvido:** Criado o 6º subdomínio `comunicacao` (4 hooks da agenda + campanhas + Outbox + Webhook plugável + fallback `wa.me`) e `RetentionPolicy` em `clientes` (média histórica $\ge 2$ visitas ou fallback 60d, com trava de agendamento futuro e cooldown de 15d). | Especificado em [`docs/modules/clientes.md`](modules/clientes.md) e [`docs/modules/comunicacao.md`](modules/comunicacao.md) (`WP-006` e `WP-007`). |

---

## 2. Itens Estacionados para Evolução Futura (Pós-Ondas Atuais)

1. **Fuso Horário IANA Multi-Região por Salão (`BR-AGE-005`):**
   - No momento, todos os salões operam sob a convenção de Horário Civil em Componentes UTC (`src/shared/civil-time`, `DEC-011`). A adição de coluna `timezone` (ex.: `America/Sao_Paulo` vs `America/Manaus`) na tabela `Salon` para cálculo relativo de lembretes permanece como evolução futura.
2. **Pagamentos Múltiplos / Split de Formas de Pagamento na Mesma Comanda (`BR-FIN-002`):**
   - O schema Prisma já possui relação `1:N` em `Pagamento`, mas a UI e o caso de uso atuais recebem uma única forma de pagamento por fechamento.
