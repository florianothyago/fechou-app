---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Folha (vaul), painel (Radix Dialog), aviso com Desfazer (sonner) e busca (cmdk)

Versões instaladas: **vaul 1.1.2**, **@radix-ui/react-dialog 1.1.19**, **sonner 2.0.7**, **cmdk 1.1.1**. Wrappers shadcn já existem em `src/components/ui/` (`drawer.tsx`, `sheet.tsx`, `sonner.tsx`, `command.tsx`): **reestilizar por variantes, não criar outro**. Documentação: https://vaul.emilkowal.ski, https://sonner.emilkowal.ski, https://cmdk.paco.me, https://www.radix-ui.com/primitives/docs/components/dialog. Referência visual: capturas `kit-01`, `pro-06-marcar-horario` (folha), `desk-04-detalhe-atendimento` (painel), `desk-03-busca`.

## Folha de baixo (celular) — vaul via `ui/drawer`

1. **Uma folha por vez.** Folha dentro de folha vira passo dentro da mesma folha.
2. Visual do lab: cantos 34 px, margem 8 px das bordas, alça no topo, fundo branco opaco, véu `rgba(26,28,35,.32)`; entrada com `--ease-sheet` ~420 ms (o vaul já anima; não sobrepor framer-motion).
3. Fecha por arrastar, Esc e toque no véu, **exceto** quando há dado digitado não salvo (pedir confirmação) ou comando em andamento.
4. Foco vai para o título ao abrir e volta ao botão de origem ao fechar (o vaul usa Radix Dialog por baixo; manter `DrawerTitle`, mesmo visualmente oculto).
5. Conteúdo alto rola dentro da folha; o botão principal fica fixo no rodapé.

## Painel lateral (computador) — Radix Dialog via `ui/sheet`

1. Sobrepõe à direita, sem empurrar a tabela; largura 400–520 px; vidro forte só na borda/cabeçalho, conteúdo opaco.
2. Abrir outro item troca o conteúdo do painel aberto (não empilha).
3. Esc fecha; `aria-labelledby` no título; links "abrir ficha" dentro do painel navegam sem perder o filtro da lista.

## Aviso com Desfazer — sonner via `ui/sonner`

1. **Toda ação reversível mostra "Desfazer" por 5 s** (`toast(msg, { action: { label: "Desfazer", onClick }, duration: 5000 })`).
2. Visual do lab: pílula escura (`bg-ink`, texto branco), acima da barra inferior no celular (`offset`), canto inferior no computador.
3. Desfazer chama um **comando** (base `useCommandController`), nunca só reverte a tela.
4. Erros de comando usam o padrão de estado de UI-00 (mensagem no lugar), não só aviso que some.
5. Um único `<Toaster />` na moldura (M1.UI-SHELL).

## Busca "/" — cmdk via `ui/command`

1. Só no computador; atalho `/` (ignorado quando o foco está num campo) e `Ctrl/⌘+K`.
2. Grupos fixos: Clientes, Agendamentos de hoje, Ações (marcar, chegou sem horário, fechar caixa), Telas. Resultados de cliente vêm do servidor com debounce de 200 ms; ações e telas são locais.
3. Recepcionista não vê ações nem telas de dinheiro (lista filtrada pelo papel da sessão).
4. Enter abre o item; Esc fecha e devolve o foco.
