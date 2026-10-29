---
tags: [fechou, adr, dec-028, design-system, ui, tailwind]
created: 2026-10-29
updated: 2026-10-29
status: proposta
---

# DEC-028 — Design system v3 e fidelidade ao lab

> **Objetivo deste documento:** Substituir o design system *Rose Luxury* (`DEC-007`) pelo design system v3 validado no lab de UX e tornar o lab a referência de aceite das telas.

**Status:** Proposta. A regra de fidelidade foi decidida por Thyago em 2026-10-29 ("se for mudar, só se for para melhor"); a ADR formaliza e aguarda aprovação. Quando aprovada, `DEC-007` passa a *Superseded por DEC-028*.

---

## 1. Contexto e Problema
- O lab v3 (`docs/prototypes/ui-exploration-20261028/lab/v3.html`) reúne as telas aprovadas de todos os usuários, com padrões em [PATTERNS](../prototypes/ui-exploration-20261028/PATTERNS.md).
- O tema atual (`src/app/globals.css`) usa outros tokens (`--secondary #B5838D`, `--muted-foreground #666`) e aponta a fonte para Geist enquanto o layout carrega Poppins.
- Sem regra explícita, cada executor tende a "simplificar" a tela e a interface se afasta do aprovado.

## 2. Decisão Técnica
1. **Tokens v3** (cores, raios, sombras, vidro, Poppins, regras de gráfico) entram em `globals.css` via `@theme inline`, conforme o cartão [tailwind-4-e-tokens-v3](../execution/mvp-finalization/ui/stack/tailwind-4-e-tokens-v3.md).
2. **Kit de componentes único:** `src/components/ui` (shadcn/Radix) reestilizado por variantes (`class-variance-authority`); não se cria um segundo kit. Componentes compostos do v3 (folha, painel lateral, segmentado, estado de leitura, calendário, gráficos) ficam em `src/components/v3/` e usam o kit base.
3. **Fidelidade ao lab como critério de aceite** (regra completa em [UI-STACK-V3](../execution/mvp-finalization/ui/UI-STACK-V3.md) § Fidelidade): cada tela é comparada à sua captura em `shots/` e ao [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md). Desvio só se for melhor, declarado no handoff com antes/depois e aprovado por Thyago.
4. **Vidro com moderação:** moldura, painel lateral, folha e destaque; tabelas, listas largas e cartões de gráfico opacos.
5. **Gráficos:** uma série = uma cor (roxo `#7A62C7`, coral `#E5605E`), escala sequencial só roxo, nunca dois eixos, tooltip e tabela alternativa (PATTERNS 2.16).
6. **Movimento** com `prefers-reduced-motion` respeitado; durações do PATTERNS.

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Usar tokens (`bg-primary`, `text-ink-2`), nunca hex solto em componente.
- **DO:** Anexar no handoff a captura da tela implementada no mesmo viewport da referência.
- **DON'T:** Mudar textos, ordem, hierarquia ou estados do lab sem declarar como desvio.
- **DON'T:** Criar classes Tailwind por concatenação de texto.

## 4. Verificação Automatizada
- Teste de tokens: `globals.css` contém os tokens v3 obrigatórios e `--font-sans` aponta para Poppins.
- Por marco: Playwright gera capturas das telas do marco no viewport do lab e `@axe-core/playwright` sem violações sérias; revisão de fidelidade pelo orquestrador.
