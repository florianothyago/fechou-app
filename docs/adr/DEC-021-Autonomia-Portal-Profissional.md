---
tags: [fechou, adr, dec-021, profissional, rbac]
created: 2026-07-28
updated: 2026-10-19
status: vigente
supersedes: DEC-019
---

# DEC-021 — Autonomia Operacional e Financeira no Portal da Profissional

> **Objetivo deste documento:** Especificar os limites exatos de autorização (`RBAC` e *ownership*) concedidos ao papel `profissional` no portal `/profissional`.

---

## 1. Contexto e Problema
Inicialmente (`DEC-019`), o portal `/profissional` era apenas de leitura, obrigando a gestora a fechar todas as comandas, cancelar agendamentos e lançar bloqueios de agenda para toda a equipe. Na rotina do salão, isso criava gargalo operacional no balcão.

## 2. Decisão Técnica
O papel `profissional` (identificado no JWT por `role: 'profissional'` e `profissionalId: string`) possui autonomia de escrita **exclusivamente sobre seus próprios registros** dentro do `salonId`:
1. **Fechar Comanda Própria (`POST /api/atendimentos/fechar`):** Permitido se e somente se `agendamento.profissionalId === x-profissional-id` (retorna `403 Forbidden` caso contrário).
2. **Cancelar Agendamento Próprio (`PUT /api/agenda/cancelar` e `POST /api/agenda/[id]/cancelar`):** Permitido se e somente se `agendamento.profissionalId === x-profissional-id`.
3. **Bloquear Agenda Própria (`POST /api/profissional/bloqueio` e `POST /api/agenda/bloqueio`):** O `profissionalId` do bloqueio é forçado para o `x-profissional-id` da sessão.

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Nos casos de uso `FecharAtendimentoUseCase`, `CancelarAgendamentoUseCase` e `CriarBloqueioAgendaUseCase`, receber `actor: { role: 'gestor' | 'profissional', profissionalId?: string }` e validar a propriedade do registro antes de mutar.
- **DON'T:** Nunca confiar em `profissionalId` enviado no body JSON quando `actor.role === 'profissional'`; usar sempre o `x-profissional-id` injetado pelo Middleware.
- **DON'T:** Nunca liberar para o papel `profissional` rotas de repasse de saldo (`POST /api/saldos/pagar`), estorno (`POST /api/transacoes/[id]/estornar`), reagendamento administrativo (`PUT /api/agenda/reagendar`), cadastros ou campanhas de CRM.

## 4. Verificação Automatizada
- Testes de autorização em `middleware.rbac.test.ts` e nos testes de UseCase garantindo `403 Forbidden` quando `profissionalId` da sessão difere do `agendamento.profissionalId`.
