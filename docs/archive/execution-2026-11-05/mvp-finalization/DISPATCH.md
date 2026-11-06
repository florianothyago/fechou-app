---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# Contrato de despacho para modelos menores

Uma fila tem pacotes e microfatias. **Não enviar o plano inteiro para um executor implementar tudo.** Escolher uma microfatia do pacote e fechar arquivos/contratos/AC; ampliar tarefa só depois de evidência de que coube e passou.

## Antes de despachar

1. Commit de specs/helper disponível no handoff e branch/worktree limpa conhecida. Executar `node scripts/validate-mvp-plan.mjs` para dependências/caminhos/estado e conflitos. O validador não dá aceite de produto e não executa tarefas.
2. Conferir tarefa/decisões/ambiente e que nenhum owner escreve mesmos paths/grupo. Claim no coordenador (tarefa, branch, paths, ambiente). Um dono de shared Tx, outro de módulo, outro de features; não dar package-lock/schema/rootpage a dois agentes.
3. Selecionar microfatia de aproximadamente 2..7 arquivos tocados e **um resultado observável**; isso é limite de despacho, não promessa de tempo ou regra que obrigue código ruim. Se precisar de mais, dividir contrato→adapter→teste→wiring em entregas compatíveis. Read set mínimo e AC originais vinculados acompanham a tarefa.
4. Fornecer interfaces exatas da spec/API-CONTRACTS e casos obrigatórios. Onde o contrato ainda não existe, tarefa é contrato/revisão, não implementação adivinhada. Os pacotes ARC possuem interfaces do módulo; CORE/API congelam os novos DTOs antes de consumidores.

## Prompt padrão

> Projeto `/Users/thyago/Documents/Projects/Fechou/app`, base de handoff `[SHA]`, sua branch/worktree `[path/ref]`. Execute apenas `[ID + microfatia]` conforme `[spec/âncora]`, seus AC e contratos API/Tx. Você é dono de `[paths exatos]`; outros agentes estão no código, preserve suas alterações e não reverta trabalho alheio. Leia AGENTS/STATE/HANDOFF e apenas a read list da tarefa. Implemente `[resultado verificável]`, sem tocar `[exclusões]`. Rode `[testes focais]`, arquitetura e tipos; PostgreSQL/E2E somente no destino/janela verificados `[ambiente]`. Não faça commit/merge/push/deploy nem mude schema/serviço se não fizer parte do despacho. Não invente produto/endpoint/DTO/valor de negócio. Reporte divergência específica ao coordenador e continue apenas partes independentes. Entregue paths, interface exportada, AC→teste→resultado, falhas/limites e wiring remanescente. Nunca declare AC integral por total de testes, mocks ou arquivos criados.

## Handoff do executor

`ID/microfatia`, base+branch+SHA/diff, arquivos tocados, contrato antes/depois (compatibilidade), AC provados/pendentes, comandos/resultados e falha inicial quando houve, identidade não sensível do ambiente, riscos/limites, próximos consumers. Nenhum segredo/cookie/grant/telefone real/corpo de mensagem em logs ou relatório.

## Revisão e integração

Coordenador/revisor compara comportamento com spec, não só com teste escrito pelo próprio executor. Revisão obrigatória de dinheiro/autorização: perda de resposta, stale key, replay reautorizado, atomicidade, centavos, no-op e concorrência real. UI: não aceitar simples mudança de pasta ou sucesso por timer; conferir responsabilidades, erro/refresh e acessibilidade. O reviewer pode pedir testes adicionais e manter o pacote parcial.

Integrar um owner por vez, resolver conflitos e executar gates comuns no SHA resultante. Schema/API/rootUI/CI são integrações sequenciais, preservando commits dos workers. Atualizar estado/evidência uma vez por lote, sem todos os agentes editarem docs globais. Falha no CI da própria entrega é corrigida no mesmo escopo e revalidada; não pedir autorização repetida para o que já foi autorizado.

## Estados permitidos

`todo` → `claimed` → `implemented` → `verified_local` → `integrated` → `verified_environment` → `accepted_pilot`, quando aplicável. `blocked_decision`/`blocked_environment` precisam causa concreta e afetam só a parte dependente. `done_local` significa a fatia revisada e verificada localmente (UI-00.A/B, CID-A e FIN-A nesta rodada), **não** AC-02 concluído, release ou receita.

Economia vem de contrato fechado, contexto pequeno, fixtures reaproveitadas, testes focais e integração coordenada. Não remover testes/segurança, usar mocks no lugar de SQL ou fazer merges sem revisão para reduzir custo.

## Prioridade por jornada aprovada em 2026-10-27

Thyago autorizou aproximar autorização, fechamento protegido e financeiro, resolvendo dependências pequenas no mesmo contexto. Não adiar uma guarda indispensável para integrar a tela. Também não bloquear uma jornada pronta por uma integração global de áreas independentes. Próximo lote: CID-B/UI-05.A/UI-06.A; após CID-B, FIN-C pode avançar no mesmo ciclo, antes de FIN-B.

O escopo continua em 61 pacotes, alguns agregando microfatias já descritas. UI-05.B (recuperação), C (prévia) e D (prova completa) têm evidência própria dentro de UI-05.FINAL. A recuperação pode ser integrada após autorização financeira transacional e contrato atual; a prévia aguarda FIN-B. UI-05.FINAL só conclui quando todas suas fatias/aceites estiverem provados. API-I integra endpoints por jornada e só termina integralmente quando todas as áreas estiverem validadas.

Economia: executor com contexto mínimo e raciocínio médio para fatia delimitada; testes focais durante desenvolvimento e gate completo uma vez na integração, repetindo só após mudança/falha pertinente. O CI pós-merge é automático; se o conteúdo é idêntico ao PR aprovado, não é necessário repetir toda a inspeção manual dos mesmos logs.

## Modo Econômico / Cerimônia por Marco — aprovado em 2026-10-27

Para evitar esgotamento da janela de contexto por burocracia documental e logs verbosos a cada micro-lote:

1. **Branch contínua por marco (commits atômicos por pacote):** trabalhar numa branch contínua do marco (ex.: `codex/mvp-stream-*`), fazendo um `git commit` atômico por pacote concluído. `git merge --no-ff` na `main` e `git push` acontecem apenas ao fechar um **marco completo** ou no encerramento da sessão.
2. **Testes focais silenciosos por tarefa:** ao concluir cada pacote individual, rodar apenas o teste focal com saída enxuta (`npx vitest run <arquivo> --reporter=dot`) e `npx tsc --noEmit`. Reservar a suíte completa (`npx vitest run --reporter=dot`), `npm run check:arch`, `npm run lint` e `npm run test:e2e` (Playwright + `next build`) para o fechamento do marco antes do merge na `main` (ou quando a tarefa alterar diretamente E2E/rotas).
3. **Atualização documental consolidada:** atualizar `WORK-QUEUE.json`, `STATE.md`, `HANDOFF.md`, `STATUS.md` e `EVIDENCE.md` **uma única vez no fechamento do marco/sessão**, em vez de reescrever os 5 arquivos a cada 3 microtarefas. Durante a execução do marco, o histórico de commits da branch é o registro imediato de progresso.
4. **Execução direta para fatias pequenas:** quando o agente principal já estiver com o contexto carregado e a microfatia tocar poucos arquivos (1 a 4 arquivos), implementar diretamente sem despachar subagente separado para não pagar leitura duplicada de contexto.

## Roteamento v3 — telas do lab e integrações (2026-10-29)

Decisão de Thyago: telas com **Claude Sonnet 5.5 (esforço alto)**, backend com **Codex GPT Terra 6.1 (esforço alto)**, orquestração pelo **Claude Opus 5.5**. Tudo do lab entra no MVP; a ordem é por dependência. Campo `executor` e `marco` em cada tarefa da [fila](WORK-QUEUE.json); `node scripts/validate-mvp-plan.mjs` exige os dois nas tarefas abertas.

| Marco | Backend (Codex) | Telas (Sonnet) | Orquestrador (Opus) |
| --- | --- | --- | --- |
| **M1 Base** | [BE-01](../../../specs/mvp-v3/backend/BE-01-BASE.md): DEPS, PROXY, TMP-B, schema, papéis, configurações, canal ao vivo | [UI-00.D](../../../specs/mvp-v3/ui/UI-00D-DESIGN-SYSTEM-V3.md): tokens, kit, dados, molduras | cartões de movimento e vaul/sonner/cmdk; M1.INT |
| **M2 Agenda** | [BE-02](../../../specs/mvp-v3/backend/BE-02-AGENDA-E-BALCAO.md) | [UI-03](../../../specs/mvp-v3/ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md), [UI-04](../../../specs/mvp-v3/ui/UI-04-PORTAL-PROFISSIONAL.md) (agenda) | cartões de calendário, fuso e dnd-kit; M2.INT |
| **M3 Cliente** | [BE-03](../../../specs/mvp-v3/backend/BE-03-RESERVA-PUBLICA.md) | [UI-02](../../../specs/mvp-v3/ui/UI-02-RESERVA-E-GESTAO-PUBLICA.md) | M3.INT |
| **M4 Atendimento** | [BE-04](../../../specs/mvp-v3/backend/BE-04-ATENDIMENTO.md) | [UI-05](../../../specs/mvp-v3/ui/UI-05-FECHAMENTO-COMPARTILHADO.md), [UI-04](../../../specs/mvp-v3/ui/UI-04-PORTAL-PROFISSIONAL.md) (ganhos) | M4.INT |
| **M5 Dinheiro** | [BE-05](../../../specs/mvp-v3/backend/BE-05-DINHEIRO.md) | [UI-06](../../../specs/mvp-v3/ui/UI-06-FINANCEIRO-CAIXA-E-REPASSES.md) | cartão Recharts 3; M5.INT |
| **M6 Comunicação** | [BE-06](../../../specs/mvp-v3/backend/BE-06-CLIENTES-E-MENSAGENS.md) | [UI-07](../../../specs/mvp-v3/ui/UI-07-CLIENTES-RETENCAO-E-COMUNICACAO.md), [UI-01](../../../specs/mvp-v3/ui/UI-01-CONTA-ONBOARDING-E-CATALOGO.md), [UI-08](../../../specs/mvp-v3/ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md) | M6.INT |
| **M7 Integração** | [INT-01](../../../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md) | [UI-08](../../../specs/mvp-v3/ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md) (Integrações) | M7.INT, QA-B |

### Ciclo de cada marco

1. **Backend primeiro:** `M?.BE-SCHEMA` (migração única), depois as tarefas do módulo. As telas de uma fatia começam quando o contrato dela está entregue (pode ser no meio do marco).
2. **Uma worktree por executor**, criada a partir da branch contínua (`codex/v3-stream`); sem limite fixo de executores, mas sem dois donos do mesmo arquivo ou ownerGroup ao mesmo tempo (o validador confere o próximo lote).
3. **Pacote de contexto por despacho:** a spec da tarefa (só a seção da tarefa e o "Pacote de contexto"), [_COMUM](../../../specs/mvp-v3/backend/_COMUM.md) (backend) ou [UI-00.D § Regras comuns](../../../specs/mvp-v3/ui/UI-00D-DESIGN-SYSTEM-V3.md) (telas), os cartões da fatia, as capturas da tela e o trecho de [API-CONTRACTS](../../../specs/mvp-v3/API-CONTRACTS.md). Nada de plano inteiro.
4. **Teste focal por tarefa**; gates completos (`test:arch`, Vitest, `tsc`, lint, PostgreSQL, Playwright, axe, `next build`) uma vez no `M?.INT`.
5. **`M?.INT` (Opus):** integra um dono por vez, roda os gates, gera as capturas das telas do marco no viewport do lab, confere a fidelidade com [INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md), junta os desvios declarados para Thyago aprovar e atualiza fila/STATE/HANDOFF/EVIDENCE uma vez.
6. **Merge na `main` e push só com OK de Thyago** ao fechar o marco.

### Prompt v3 (acrescentar ao prompt padrão)

> Executor `[Sonnet 5.5 | Codex Terra 6.1]`, esforço alto. Tarefa `[ID]` do marco `[M?]`. Leia só: `[spec § tarefa + Pacote de contexto]`, `[_COMUM | UI-00.D § Regras comuns]`, `[cartões]`, `[capturas]`. Telas: siga a captura; mudança só se for melhor, declarada no handoff com antes/depois. Backend: não toque schema fora de `M?.BE-SCHEMA`. Rode só o teste focal e `tsc`. Não faça commit na `main`, merge, push ou envio real de mensagem.

### O que não é despachado sem Thyago
Mensagem para outro terminal/agente (Orca) sem OK; `M3.BE-STORAGE` (D-06) e `M7.CONECTAR` (D-05) antes da decisão e do ambiente; qualquer envio real (só para o número/e-mail do Thyago, com OK).

## Economia de tokens (Thyago, 2026-10-30)

Medição da sessão de 2026-10-29: o orquestrador numa conversa única e longa custou ~85% do limite (≈400 mil tokens de contexto reenviados por chamada). Regras:

1. **Sessão curta do orquestrador:** uma por marco ou lote; começa só com STATE (cursor), HANDOFF (último) e a fila; encerra com handoff enxuto.
2. **Poucos passos do orquestrador:** esperar a notificação de término (sem ler terminal no meio), ler só o handoff final, responder perguntas de uma vez.
3. **Pacote por tarefa:** `packs/<ID>.md` com DTOs exatos, arquivos que pode tocar, trecho relevante do lab (não o arquivo inteiro), AC e comandos de teste. O prompt do executor é "leia `packs/<ID>.md` e execute".
4. **Distribuição:** backend e telas simples (formulários, listas, cadastros) com Codex (cota separada); Sonnet só nas telas de risco visual, em esforço médio salvo agenda/arrastar e painéis com gráfico.
5. **Contrato fechado antes de despachar**; detalhe menor o executor decide e lista no handoff.
6. **Higiene:** fechar terminal e remover worktree ao integrar; não repetir `npm ci` desnecessário.
7. **`/clear` no mesmo terminal entre pacotes (Thyago, 2026-10-30):** a sessão de telas reaproveita o terminal; digitar `/clear` e mandar o próximo pedido. O custo vem do contexto reenviado, não do terminal. O orquestrador usa `/compact` antes de um lote novo e grava decisões em STATE/HANDOFF/filas/PERGUNTAS.
8. **Codex sem interrupção:** `codex -a never -s danger-full-access` na worktree dele (o modo `workspace-write` deixa o `.git` só leitura mesmo com `--add-dir`).
9. **Vigia por script (Thyago, 2026-10-30):** o orquestrador não lê terminais por conta própria. Um script em segundo plano (Monitor) lê a tela dos agentes a cada 45 s com `orca terminal read` e só acorda o orquestrador quando um agente fica parado (3 leituras seguidas), pede aprovação ou bate o limite. Ao acordar: pacote do Opus pronto → `/clear` + próximo pacote; pergunta resolvida pelo lab ou por `PERGUNTAS.md` → responder e registrar; decisão de produto nova → avisar Thyago. Orquestrador faz `/compact` entre pacotes para baratear cada acordada.
10. **Fases por tela, com captura (Thyago, 2026-10-30):** teste verde não prova tela igual ao lab. Cada tela passa por:
    - **A. Servidor ligado (Codex):** todas as rotas da tela existem e respondem; lista de rotas prontas por tela.
    - **B. Base da tela (Gemini, mais barato):** tela ligada às rotas reais, com dados reais e desenho do kit v3. Entrega com **captura da tela rodando** (Postgres local + dados de exemplo) ao lado da captura do lab.
    - **C. Acabamento (Opus):** só depois que A estiver completo para a tela; detalhes finos iguais ao lab, de novo com captura lado a lado.
    - **D. OK do Thyago:** página de comparação lab × app por tela.
    Pré-requisito único: Postgres local (`npm run db:integration:up`, Docker) com migrações e um script de dados de exemplo; o servidor de desenvolvimento usa esse banco, **nunca** o Supabase do `.env`. Uma tela só é marcada pronta com a captura.
    **Proibido dado fixo (orquestrador, 2026-11-03):** a captura vale só com dados do servidor (seed). Nada de nomes, valores, datas ou listas do lab no código da tela, nem desvio `isTest`/`VITEST`/`NODE_ENV` para os testes verem outra tela. Os nomes da captura serão os do seed; a comparação é de estrutura, elementos e acabamento. Falta dado: pedir seed ou campo em `PERGUNTAS.md`. Guarda: `src/__tests__/ui/sem-dados-fixos.test.ts`.
11. **Vários Gemini em paralelo (Thyago, 2026-10-30, opção C):** cada Gemini em worktree própria (`worktrees/<escopo>`, branch `gemini/<escopo>` criada de `codex/v3-stream`) e com **pastas exclusivas** (ex.: `src/features/inicio` + `configuracoes`; `src/features/agenda` + `gestora-mobile`). Arquivos compartilhados (`src/features/shell`, `src/components/v3`, `globals.css`, seed, `prisma/`) só com um dono. `app/` não é editada pelos Gemini: o orquestrador faz o merge de cada branch quando ela tem commit novo, e Thyago testa ali.
    - Preparar worktree: `git worktree add -b gemini/<e> ../worktrees/<e> codex/v3-stream`; `cp -cR node_modules` (clone APFS, instantâneo); copiar `.env.development.local` e `.env.integration.local`; `npx prisma generate`; `tsc`.
    - Abrir: `orca terminal create --worktree id:folder:9bcbd462-518d-48b0-beaf-33eb31660823 --command "cd <wt> && agy --dangerously-skip-permissions"`; aceitar "Do you trust" com Enter; mandar o prompt com regras + escopo + porta (3001, 3002…).
    - Modelo: `agy models`. Padrão é Gemini 3.8 Flash medium. Para tela, usar **Flash high** (barato e mais cuidadoso na comparação visual); Gemini 4 Argon para tela complexa, se houver cota. `agy` também oferece Claude Opus/Sonnet pela cota do Google (não gasta o limite do Claude). Trocar com `/model` (abre quando o agente pausa) ou `agy --model <id> --effort <nível>` ao abrir.
    - Referência de qualidade para o Gemini copiar: `src/features/profissional/ganhos-profissional.tsx`.
    - Leitura obrigatória no prompt de cada Gemini: `AGENTS.md`, `ui/UI-00D-DESIGN-SYSTEM-V3.md`, `ui/UI-STACK-V3.md` (dados só via TanStack Query + query-keys + `requestJson`), a spec § v3 da área (`ui/UI-0X`), as capturas do lab e `node_modules/next/dist/docs/` em dúvida de API. Antes de começar: `git merge codex/v3-stream` + `prisma generate`.
12. **Limites de gasto (Thyago, 2026-11-04):** a rodada de 2026-11-03/04 gastou cerca de 12,5 M de peso (estimativa pela proporção de preços da API) em 155 chamadas e não entregou nenhum relatório de auditoria.
    - Agente pesado em paralelo só com OK de Thyago, depois de mostrar o gasto estimado.
    - Script antes de modelo: o que dá para verificar por teste, SQL ou Playwright não vai para um agente. O modelo só julga a lista de falhas.
    - Cada achado vai para arquivo na hora em que é encontrado; relatório só no fim é proibido.
    - Agente para em cerca de 100 mil tokens de contexto, com o que achou salvo.
    - Não retomar agente parado há mais de 1 hora: o cache expira e cada chamada regrava o contexto inteiro. Abrir sessão nova a partir do arquivo de achados.
    - Orquestrador: acima de cerca de 150 mil tokens de contexto, grava handoff e encerra antes de abrir trabalho novo.

