---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-STACK-V3 — ferramentas, regras de uso e dados ao vivo para as telas v3

Data: 2026-10-29. Branch: `docs/ux-v3-specs`. Escopo: todas as telas do [lab v3](../../../prototypes/ui-exploration-20261028/lab/v3.html) (profissional, gestora celular, gestora computador, recepcionista, cliente, primeiro acesso), com padrões em [PATTERNS.md](../../../prototypes/ui-exploration-20261028/PATTERNS.md). Este documento é **referência obrigatória** para todo executor de tela (Sonnet 5.5) e para o backend que entrega os contratos de dados ao vivo (Codex). Decisões humanas citadas: Thyago, 2026-10-29.

## Decisões desta rodada

1. **Tudo do lab entra no MVP** (sem corte por prioridade); a ordem é só de dependência (marcos M1..M7 no [DISPATCH](../../../archive/execution-2026-11-05/mvp-finalization/DISPATCH.md)).
2. **PWA depois do MVP.** As telas nascem prontas para virar PWA (layout responsivo, sem depender de hover no celular, ícones e manifesto podem entrar depois). No MVP, notificação = sino dentro do app + mensagens de WhatsApp/e-mail.
3. **Dados otimizados e ao vivo** para painéis e informações do dia (ver "Dados ao vivo").
4. **Next.js já está na última estável (16.4.3, verificado em 2026-10-29).** Atualizações de dependência que entram no marco M1, num pacote próprio com gate completo e `next build`: React 19.2.7 → 19.3.x, Recharts 2.15 → 3.x (conferir compatibilidade de `src/components/ui/chart.tsx`), TanStack Query 5.82 → 5.10x. Nada disso é feito nesta branch de documentação.
5. **Limpeza de dependências sem uso fica fora** desta rodada (sem impacto direto agora).
6. **Fidelidade ao lab (Thyago, 2026-10-29):** toda tela implementada segue o **mesmo padrão de UI do lab v3** — layout, hierarquia, componentes, tokens, textos, estados e movimento. **Só pode mudar se for para melhor**, e a mudança precisa ser declarada no handoff (o que mudou, por quê, captura antes/depois) para Thyago aprovar. "Ficou mais simples de implementar" não é motivo.

## Fidelidade ao lab (critério de aceite de toda tela)

- **Referência por tela:** captura em [`prototypes/ui-exploration-20261028/shots/`](../../../prototypes/ui-exploration-20261028/shots) (93 telas, nomeadas `pro-*`, `gm-*`, `cli-*`, `desk-*`, `onb-*`, `kit-*`; fotos do salão bloqueadas) + o próprio lab rodando (`lab/v3.html`) para interação e movimento. O inventário que liga tela, captura, regras e spec fica em `prototypes/ui-exploration-20261028/INVENTORY-V3.md`.
- **Aceite visual por tela:** comparar lado a lado com a captura (mesmo viewport: celular 390 px na moldura, computador 1180 px) — mesma composição, mesmos textos, mesmos estados; diferenças só de dado real.
- **Desvio permitido** apenas se melhora (acessibilidade, legibilidade, desempenho, consistência) e vier declarado no handoff do executor; desvio não declarado reprova a fatia.
- **Revisão:** o orquestrador (Opus 5.5) confere a fidelidade ao integrar cada marco; não é refeita a cada microtarefa (modo econômico).

## Papel de cada biblioteca

| Necessidade (tela v3) | Usar | Regra |
| --- | --- | --- |
| Tokens v3 (cores, raios, sombras, vidro, Poppins) | Tailwind v4 (`@theme` em CSS) + `next/font` | Tokens do lab viram variáveis CSS/`@theme`; vidro só na moldura, painéis e destaque; conteúdo largo opaco (PATTERNS 2.9, 2.10) |
| Componentes base | `src/components/ui` (shadcn/Radix) + `class-variance-authority` + `tailwind-merge` | Reestilizar por variantes, não criar segundo kit; acessibilidade do Radix não é removida |
| Folha de baixo (celular) | `vaul` (`ui/drawer`) | Uma folha por vez; foco preso e Esc/arrastar fecham |
| Painel lateral (computador) | Radix Dialog/Sheet (`ui/sheet`) | Sobrepõe sem empurrar conteúdo; largura 400–520 px |
| Controle segmentado, abas | Radix ToggleGroup/Tabs + `framer-motion` (`layoutId`) | Polegar desliza; respeitar `prefers-reduced-motion` |
| Animações | `framer-motion` 12 | Só onde CSS não resolve (layout, contadores, entrada de folha); durações do PATTERNS |
| Busca "/" | `cmdk` (`ui/command`) | Atalho só no computador; resultados agrupados |
| Aviso com Desfazer | `sonner` (`ui/sonner`) | Toda ação reversível mostra Desfazer por 5 s |
| Calendário semana/mês | `react-day-picker` 9 (`ui/calendar`) | Pontos de disponibilidade por modificadores; dia lotado clicável só onde há lista de espera |
| Datas e fuso por salão (BR-AGE-013) | `date-fns` 4 + `@date-fns/tz` (dependência nova, entra em M1) | Toda data exibida no fuso do salão; alinhar com [SPEC-CIVIL-TIME-E2E](../../../archive/execution-2026-11-05/SPEC-CIVIL-TIME-E2E.md) |
| Agenda em colunas e arrastar | grade própria + `@dnd-kit/core` | Arrastar também por teclado; soltar abre confirmação, nunca grava direto |
| Tabelas | `@tanstack/react-table` + `ui/table` | Ordenar/filtrar no cliente só em listas pequenas; paginação do servidor nas grandes |
| Gráficos de linha/área/barra | Recharts via `ui/chart` | Regras de gráfico do PATTERNS 2.16: uma série = uma cor, no máximo roxo `#7A62C7` + coral `#E5605E`, grade fina, tooltip e tabela alternativa, nunca dois eixos |
| Mapa de calor, minigráficos, barra de meta, anéis | SVG/CSS próprio | Mesmo vocabulário visual do lab |
| Galeria de fotos | `embla-carousel-react` (`ui/carousel`) | Pontos de posição; imagem otimizada |
| Código de verificação (BR-CLI-008) | `input-otp` | Só depois do contrato de verificação existir |
| Formulários | `react-hook-form` + `zod` | Reusar os esquemas zod do backend quando existirem |
| Fotos | `next/image` + Supabase Storage (decisão pendente de ADR) + `sharp` no servidor | Até 3 fotos por serviço; recorte 4:5 |
| Ícones | `lucide-react` | Mesmos ícones do lab; engrenagem, cédula e prancheta na barra |
| Testes | Vitest + Testing Library + Playwright + `@axe-core/playwright` | Teste focal por tarefa; E2E e axe por marco (modo econômico) |

## Dados ao vivo

1. **Leituras com cache — TanStack Query.** Cada leitura tem uma chave por salão e recurso (`["salao", id, "agenda", dia]`). Mantém dado anterior visível ao recarregar, marca "desatualizado" sem zerar e respeita os estados de leitura de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md) (carregando, vazio, erro, desatualizado, incerto, confirmado). Erro de leitura nunca vira lista vazia nem R$ 0,00.
2. **Escritas — base própria** (`src/features/shared/commands`: intenção, chave de idempotência, recuperação). Ao confirmar, invalida só as chaves afetadas (mapa evento → chaves).
3. **Tempo real por eventos.** O backend já grava eventos de domínio (outbox). Contrato novo: **canal SSE por salão** (rota autenticada, runtime Node) que envia `{ tipo, recurso, id, ocorridoEm }` sem dados sensíveis; o cliente invalida as chaves correspondentes e recarrega só o que mudou. Sem conexão: volta a consultar a cada 30 s e mostra "atualizado há X min". O transporte pode virar Supabase Realtime depois sem mudar telas.
4. **Mapa evento → telas** (exemplos): `atendimento.concluido` → Início, Agenda, Financeiro (Dia, Visão geral); `agendamento.criado|alterado` → Início, Agenda, Clientes; `mensagem.status` → Mensagens; `caixa.fechado` → Financeiro Dia.

## Cartões de biblioteca (para os agentes)

Os modelos conhecem as bibliotecas em geral, mas erram em versões que mudaram depois do treino e não conhecem os padrões deste projeto. Em vez de extrair documentação inteira, cada biblioteca tem um **cartão curto** em `ui/stack/`: versão instalada e link da documentação dessa versão; 5–10 regras e armadilhas; uso neste projeto com exemplo mínimo. Cada despacho anexa **só os cartões das bibliotecas da fatia** (economia de contexto, ver [DISPATCH](../../../archive/execution-2026-11-05/mvp-finalization/DISPATCH.md) "Modo Econômico").

| Cartão | Fonte | Prioridade |
| --- | --- | --- |
| `next-16.md` | `node_modules/next/dist/docs` (474 páginas da versão instalada) | Primeiro: muda cache, rotas, SSE |
| `tailwind-4-e-tokens-v3.md` | documentação oficial v4 + `lab/v3.css` | Primeiro |
| `dados-ao-vivo.md` (TanStack Query + SSE + base própria) | documentação oficial + `src/features/shared` | Primeiro |
| `recharts-3-e-regras-de-grafico.md` | `CHANGELOG` + documentação v3 + PATTERNS 2.16 | Antes de M5 |
| `react-day-picker-9.md`, `date-fns-tz.md` | documentação oficial | Antes de M2 |
| `dnd-kit.md` | documentação oficial | Antes de M2 |
| `framer-motion-e-movimento.md`, `vaul-sonner-cmdk.md` | documentação oficial + PATTERNS | Antes de M1 telas |

Cada cartão registra a data e a versão; ao atualizar a dependência, o cartão é revisto no mesmo pacote.
