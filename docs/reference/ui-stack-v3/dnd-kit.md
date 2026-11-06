---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Arrastar na agenda: dnd-kit

Versões: **@dnd-kit/core 6.3.1**, **@dnd-kit/sortable 10.0.0**, **@dnd-kit/utilities 3.2.2** (`@dnd-kit/modifiers` **não** está instalado; não adicionar sem pedir). Documentação: https://docs.dndkit.com. Referências: `desk-06-agenda-dia`, `desk-07-marcar-encaixe`, `desk-09-remarcar`, `desk-10-agenda-semana`; lab `v3-desk-ops.js` (blocos `.blk`, lacunas `.gap3`, `op-move`).

## Regras

1. **Arrastar só propõe; nunca grava.** Soltar um bloco abre a confirmação de remarcar (nova hora, nova profissional se mudou de coluna) e só o comando `reagendar` grava. Conflito `409` volta o bloco para o lugar e explica.
2. **Grade própria** (colunas por profissional × linhas de 15 min) com `useDroppable` por célula/lacuna e `useDraggable` por bloco. Não usar `sortable` aqui (não é lista reordenável).
3. **Sensores:** `PointerSensor` com `activationConstraint: { distance: 6 }` (clique continua abrindo o detalhe) e **`KeyboardSensor`** com `coordinateGetter` próprio que move por 15 min (↑/↓) e por coluna (←/→); Espaço pega e solta, Esc cancela. Arrastar por teclado é obrigatório.
4. **Acessibilidade:** `accessibility.announcements` em português ("Atendimento de Ana pego. Solte às 15:30 com Débora."); `screenReaderInstructions` próprio.
5. **Snap e limites** calculados à mão (sem `@dnd-kit/modifiers`): arredondar para 15 min e prender dentro do expediente do dia.
6. **Overlay:** `DragOverlay` com a cópia do bloco (opacidade .9, sombra `shadow-lift`); o bloco original fica pontilhado no lugar até confirmar.
7. **Celular:** sem arrastar na agenda do celular (gestora e profissional usam "Remarcar" pela folha); `pointer: coarse` desliga o arrastar.
