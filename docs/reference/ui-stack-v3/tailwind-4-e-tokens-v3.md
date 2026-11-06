---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Tailwind CSS 4 e tokens v3

Versão instalada: **tailwindcss 4.3.2** (`@tailwindcss/postcss`, `tw-animate-css`). Fonte de verdade visual: [lab v3](../../prototypes/ui-exploration-20261028/lab/v3.css) e [PATTERNS 2.9](../../prototypes/ui-exploration-20261028/PATTERNS.md). Documentação: https://tailwindcss.com/docs (versão 4).

## Regras e armadilhas

1. **Configuração é em CSS**, não em `tailwind.config.js`: `@import "tailwindcss"`, tokens em `@theme`, variantes em `@custom-variant`, utilitários próprios em `@utility`. Neste projeto tudo fica em `src/app/globals.css`.
2. **`@theme` × `@theme inline`:** use `@theme inline` quando o token aponta para outra variável (`--color-primary: var(--primary)`), como o projeto já faz; senão o valor fica preso no momento da definição.
3. **Namespaces geram utilitários:** `--color-*` → `bg-*/text-*/border-*`, `--radius-*` → `rounded-*`, `--shadow-*` → `shadow-*`, `--font-*` → `font-*`. Token novo do lab entra no namespace certo, não como valor solto.
4. **Opacidade por modificador** (`bg-primary/10`) funciona com `color-mix`; não criar cores "primary-light" à mão quando o modificador resolve.
5. **Variável CSS direta:** `bg-(--minha-var)` (sintaxe v4) em vez de `bg-[var(--minha-var)]`.
6. **Classes montadas por string não são detectadas.** Use mapas completos (`{ ok: "bg-green-50 text-green-700" }`) ou `cva`; nunca `"bg-" + cor`.
7. **Animações** vêm de `tw-animate-css` (substitui `tailwindcss-animate`); respeitar `motion-reduce:`.
8. **Tema escuro:** existe `@custom-variant dark` mas o MVP é claro; não criar variantes escuras novas sem decisão.

## Tokens v3 (do lab para `globals.css`)

| Papel | Lab v3 | Hoje em `globals.css` | Ação |
| --- | --- | --- | --- |
| Fundo | `--bg #FAF9F6` | `--background #FAF9F6` | manter |
| Texto | `--ink #1A1C23`, `--ink-2 #4A4D57`, `--ink-3 #8A8D96` | `--foreground #1A1C23`, `--muted-foreground #666666` | trocar muted para `#8A8D96`, criar `--ink-2` |
| Roxo | `--purple #907AD6`, `--purple-d #7A62C7`, `--purple-50 #F3F0FC`, `--purple-100 #E7E1F8` | `--primary #907AD6` | acrescentar escala |
| Coral | `--coral #F28482`, `--coral-d #E5605E` | `--accent #F28482` | acrescentar `coral-d` |
| Status | `--green #2E9E6A`, `--amber #C9831A`, `--red #D64545` (+ fundos 50) | parcial | completar |
| Hairline | `--hair rgba(60,60,67,.13)` | — | criar |
| Gráfico | série 1 `#7A62C7`, série 2 `#E5605E`; escala do mapa de calor só roxo | `--chart-1..5` genéricos | substituir (PATTERNS 2.16) |
| Vidro | branco 60% + `saturate(180%) blur(28px)` + borda em degradê + brilho | — | `@utility glass` + `glass-strong` |

- **Fonte:** o layout carrega Poppins em `--font-poppins`, mas `@theme` define `--font-sans: var(--font-geist-sans)` → corrigir para `--font-sans: var(--font-poppins)` no M1 (hoje o texto pode não sair em Poppins).
- **Vidro só em moldura, painel lateral, folha e destaque;** tabelas, listas largas e cartões de gráfico são opacos (`rgba(255,255,255,.9)`), conforme a divergência Apple registrada em PATTERNS 2.9.
- Números grandes em Poppins 300 com centavos menores; números em tabelas com `tabular-nums`.
