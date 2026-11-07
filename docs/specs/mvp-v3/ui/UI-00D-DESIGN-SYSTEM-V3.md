---
id: UI-00.D
status: specified
date: 2026-10-29
marco: M1
executor: claude-sonnet-5.5-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-00.D — Design system v3, kit, moldura e dados ao vivo no cliente

Resultado: tokens, componentes, molduras (celular e computador) e camada de dados ao vivo prontos para que as telas dos marcos M2–M7 sejam só composição. Decisão em [DEC-028](../../../adr/DEC-028-Design-System-v3-e-Fidelidade-ao-Lab.md) e [DEC-030](../../../adr/DEC-030-Canal-de-Eventos-ao-Vivo-por-Salao.md) (propostas); stack em [UI-STACK-V3](UI-STACK-V3.md).

## Regras comuns das telas v3 (valem para UI-01..08)

- **Executor:** Claude Sonnet 5.5, esforço alto; orquestração e revisão de fidelidade pelo Opus 5.5 ([DISPATCH](../../../archive/execution-2026-11-05/mvp-finalization/DISPATCH.md) § Roteamento v3).
- **Fidelidade ao lab:** cada tela segue a captura listada no [INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md) e o lab rodando; desvio só para melhor, declarado no handoff com antes/depois ([UI-STACK-V3](UI-STACK-V3.md) § Fidelidade). Esta regra **substitui** o "não mudar a identidade visual" das specs v2.
- **Cartões:** anexar só os da fatia — sempre [next-16](../../../reference/ui-stack-v3/next-16.md), [tailwind-4-e-tokens-v3](../../../reference/ui-stack-v3/tailwind-4-e-tokens-v3.md) e [dados-ao-vivo](../../../reference/ui-stack-v3/dados-ao-vivo.md); os demais conforme a tela.
- **Dados:** leitura com TanStack Query + `ReadState`; escrita com `useCommandController`; nunca erro como vazio ou R$ 0,00; nada de cálculo de dinheiro na tela.
- **Papéis:** a tela mostra o que o servidor devolve (`DEC-027`); não esconder campo recebido "por CSS".
- **Contratos:** só [API-CONTRACTS](../API-CONTRACTS.md) § v3; faltou algo, parar e reportar.
- **Testes (modo econômico):** por tarefa, teste de componente focal + `tsc`; por marco, Playwright das jornadas, capturas no viewport do lab (celular 390 px, computador 1180 px) e `@axe-core/playwright`.
- **Acessibilidade:** teclado, foco visível, Esc fecha folha/painel, alvos ≥ 44 px no celular, zoom 200 %, `prefers-reduced-motion`.

## Pacote de contexto
`lab/v3.css`, `lab/v3.js` (componentes `St`, folhas, segmentado), PATTERNS 2.9–2.16, captura `kit-01`, `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/`, `src/features/shared/`.

## Tarefas e aceite

1. **M1.UI-TOKENS:** tokens v3 em `globals.css` (`@theme inline`), `--font-sans` → Poppins, `@utility glass` e `glass-strong`, cores de gráfico. AC: teste de tokens verde; telas atuais continuam legíveis. Exceção decidida por Thyago em 2026-10-30: cinza secundário, botões roxo/coral e degradê de destaque ficam iguais ao lab, mesmo abaixo de AA.
2. **M1.UI-KIT:** `src/components/v3/` — folha (vaul), painel lateral (Sheet), segmentado com polegar animado, cartão, pílula, estado de leitura (`St`: carregando, vazio, erro, desatualizado), aviso com Desfazer (sonner), busca "/" (cmdk), cabeçalho de seção, número grande com centavos menores. AC: página interna `/dev/kit` (só em desenvolvimento) igual ao `kit-01`; teste de componente por item com teclado.
3. **M1.UI-DATA:** provider do TanStack Query (padrão do guia do Next), fábrica `qk`, adaptador para `ReadState`, `EventSource` único com mapa `event-keys.ts` e fallback de 30 s, selo "atualizado há X min". AC: testes do adaptador e do mapa; reconexão com `Last-Event-ID`.
4. **M1.UI-SHELL:** molduras — barra inferior da profissional (Agenda · Ganhos · Início · Histórico · Perfil, como no lab; decisão de Thyago em 2026-10-30), da gestora no celular (Agenda · Clientes · [Início] · Mensagens · Financeiro, `gm-01`), barra lateral do computador com ícones v3 (`desk-01`), sino de notificações, troca por papel (recepcionista sem Financeiro/Cadastros/Configurações). AC: navegação por papel igual ao lab; rotas proibidas não aparecem nem abrem.

## Não escopo
Conteúdo das telas (UI-01..08 nos marcos); PWA (depois do MVP).


## Marca (Thyago, 2026-10-30)

- **Logo oficial:** `public/brand/fechou-logo.png` (F abstrato em degradê roxo → rosa, 1254×1254, fundo branco, sem transparência). Substitui o "F" de texto da barra lateral, o login/primeiro acesso, o ícone da aba (no lugar do 💅) e o ícone do app instalado.
- Gerar a partir dela: versão com fundo transparente, `favicon` 32/16, `apple-touch-icon` 180 e ícones 192/512 do manifesto.
- O degradê da logo (violeta mais azulado e rosa) é mais saturado que os tokens do lab (`#907AD6`/`#F28482`). Os tokens do app **não mudam** por causa da logo, salvo decisão nova do Thyago.
