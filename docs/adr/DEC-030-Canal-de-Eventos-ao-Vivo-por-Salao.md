---
tags: [fechou, adr, dec-030, tempo-real, sse, tanstack-query, shared]
created: 2026-10-29
updated: 2026-10-29
status: proposta
---

# DEC-030 — Canal de eventos ao vivo por salão (SSE) e cache no cliente

> **Objetivo deste documento:** Manter Início, Agenda e Financeiro atualizados entre aparelhos sem consulta constante, como pedido por Thyago em 2026-10-29 ("otimizado para atualizar os dash e as informações em tempo real").

**Status:** Proposta. Desenho apresentado e aceito na conversa de 2026-10-29 ([UI-STACK-V3](../execution/mvp-finalization/ui/UI-STACK-V3.md) § Dados ao vivo); a ADR formaliza e aguarda aprovação.

---

## 1. Contexto e Problema
- A recepcionista marca "Chegou" no balcão e a profissional precisa ver no celular; um fechamento precisa aparecer no painel da gestora.
- Consultar o servidor a cada poucos segundos gasta recursos e ainda atrasa.
- Os módulos já gravam eventos de domínio na outbox (`DEC-025`).

## 2. Decisão Técnica
1. **Leituras no cliente com TanStack Query**, chaves por salão, adaptadas aos estados de leitura de `src/features/shared/feedback/read-state.ts`; escritas pela base de comandos (`useCommandController`) com invalidação depois do recibo.
2. **Rota `GET /api/eventos`** (Route Handler, runtime Node, sem cache) em SSE (eventos enviados pelo servidor):
   - Sessão obrigatória; escopo do salão pelos headers do proxy (`DEC-014`); o papel filtra os tipos (ex.: recepcionista não recebe `caixa.*`, `repasse.*`).
   - Evento `{ id, tipo, recurso, recursoId, ocorridoEm }` sem dados pessoais nem valores; `id` = cursor da outbox; retomada por `Last-Event-ID`; batimento a cada 25 s.
   - Origem no MVP: leitura da outbox por cursor; trocar por `LISTEN/NOTIFY` ou Supabase Realtime depois sem mudar o contrato.
3. **Fallback:** sem conexão, as telas ao vivo consultam a cada 30 s e mostram "atualizado há X min".
4. **Mapa evento → chaves** num arquivo único testado (`src/features/shared/live/event-keys.ts`).

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Invalidar só as chaves do mapa; manter dado anterior visível ao recarregar.
- **DON'T:** Enviar no canal nome de cliente, telefone, valor ou dado de saúde.
- **DON'T:** Usar o canal para comandos; ele só avisa que algo mudou.
- **DON'T:** Mostrar erro de leitura como lista vazia ou R$ 0,00.

## 4. Verificação Automatizada
- Teste de rota: sem sessão → `401`; eventos de outro salão nunca aparecem; recepcionista não recebe tipos financeiros.
- Teste do mapa evento → chaves.
- Teste de retomada com `Last-Event-ID`.
