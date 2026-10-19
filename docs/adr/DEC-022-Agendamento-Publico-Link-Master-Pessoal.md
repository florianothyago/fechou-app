---
tags: [fechou, adr, dec-022, agendamento-publico, link-pessoal]
created: 2026-07-28
updated: 2026-10-19
status: vigente
---

# DEC-022 — Agendamento Público Híbrido (Link Master vs. Link Pessoal)

> **Objetivo deste documento:** Definir o funcionamento dos dois modos de entrada do agendamento público (`/[slug]/agendar`) e o cálculo de disponibilidade com adicionais.

---

## 1. Contexto e Problema
Salões divulgam tanto um link geral na bio do Instagram do salão quanto links individuais divulgados por cada profissional em suas próprias redes sociais.

## 2. Decisão Técnica
A rota pública `/[slug]/agendar` opera em dois modos determinados pelo query param `?profissional=[id]`:
1. **Link Master (`/[slug]/agendar`):** Lista todos os serviços ativos do salão e permite à cliente escolher uma profissional específica ou a opção `"Qualquer Profissional"` (que consolida todos os horários livres de todas as profissionais ativas).
2. **Link Pessoal (`/[slug]/agendar?profissional=[id]`):** Valida que a profissional pertence ao salão (`slug`) e está `ativo: true`, pré-fixa a profissional escolhida e pula a etapa de seleção de profissional.
3. **Duração Total Composta:** O cálculo de disponibilidade (`DisponibilidadeEngine`) soma `servico.duracaoMinutos + sum(adicionais.duracaoMinutos)` e desconta tanto agendamentos ativos (`confirmado`, `em_andamento`) quanto bloqueios de horário (`BloqueioAgenda`).

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** O botão "Copiar Meu Link" no portal `/profissional` deve gerar `https://<host>/${salonSlug}/agendar?profissional=${profissionalId}`.
- **DON'T:** Nunca gerar `/${salonSlug}?profissional=${id}` sem o segmento `/agendar`.

## 4. Verificação Automatizada
- Testes unitários de `DisponibilidadeEngine` com serviço + adicionais + bloqueios e teste de renderização/link no portal profissional.
