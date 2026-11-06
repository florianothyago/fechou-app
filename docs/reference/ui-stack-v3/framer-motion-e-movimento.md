---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Movimento: CSS primeiro, framer-motion 12 quando precisa

Versão instalada: **framer-motion 12.42.2** (o mesmo motor também é publicado como pacote `motion`; aqui o import é `framer-motion`, não adicionar `motion`). Documentação: https://motion.dev/docs/react. Referência visual: [lab v3](../../prototypes/ui-exploration-20261028/lab/v3.css) e `lab/styles.css` (curvas).

## Vocabulário do lab (usar estes valores)

| Token | Valor | Uso |
| --- | --- | --- |
| `--ease` | `cubic-bezier(.2,0,0,1)` | Padrão de 80 % das transições (entrada, hover, troca de estado) |
| `--ease-sheet` | `cubic-bezier(.32,.72,0,1)` | Folha, painel, polegar do segmentado |
| `--ease-pop` | `cubic-bezier(.175,.885,.32,1.275)` | Só confirmações pontuais (selo de sucesso) |
| Durações | 120 ms toque/press · 200–250 ms troca de estado · 300–420 ms folha/painel · 600–1000 ms contadores, barras e anéis de gráfico | Saída ≈ 70 % da entrada |

## Regras

1. **CSS resolve a maior parte:** hover, press (`scale(.97)`), troca de cor, entrada simples. Usar `transition`/`@keyframes` com os tokens acima, declarados no `globals.css` (M1.UI-TOKENS).
2. **framer-motion só onde CSS não resolve:** polegar do segmentado que desliza entre opções (`layoutId`), lista que reordena (`layout`), saída de item com `AnimatePresence`, contador numérico (`useMotionValue` + `animate`). Componentes com `motion.*` são **client components** (`"use client"`).
3. **Movimento reduzido sempre:** `MotionConfig reducedMotion="user"` uma vez no provider da moldura; no CSS, `@media (prefers-reduced-motion: reduce)` zera animações decorativas (contadores mostram o valor final).
4. **Nunca animar** largura/altura de layout grande nem `top/left`: usar `transform` e `opacity`.
5. **Não animar dado que mudou por evento ao vivo** com destaque chamativo: no máximo um realce de 600 ms no item (sem pular a lista).
6. **Sem animação no primeiro carregamento de tabelas** e listas longas; só em interação.
7. **Folha e painel** usam vaul/Radix (ver [vaul-sonner-cmdk](vaul-sonner-cmdk.md)); não recriar com framer-motion.

## Exemplo mínimo — segmentado com polegar

```tsx
"use client"
import { motion } from "framer-motion"
export function Segmented({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="radiogroup" className="relative grid auto-cols-fr grid-flow-col rounded-full bg-ink/5 p-[3px]">
      {options.map(o => (
        <button key={o.id} role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)} className="relative h-9 rounded-full text-sm font-medium">
          {o.id === value && <motion.span layoutId="seg-thumb" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ duration: 0.38, ease: [0.32, 0.72, 0, 1] }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
```
