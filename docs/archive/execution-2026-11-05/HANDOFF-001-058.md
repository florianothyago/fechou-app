---
tags: [fechou, execution, handoff, multi-agent, multi-model, dec-024, dec-025]
created: 2026-10-19
updated: 2026-11-04
status: vigente
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# HANDOFF.md — Protocolo de Passagem de Bastão Multi-Agente e Multi-Modelo

> **Objetivo deste documento:** Garantir continuidade sem perda de contexto quando o desenvolvimento alternar entre diferentes agentes ou modelos de LLM (ex.: Claude Opus/Sonnet $\leftrightarrow$ Gemini Pro $\leftrightarrow$ GPT/Codex).

---

## 1. Protocolo de Inicialização de Sessão (Boot Checklist)

Qualquer agente que assumir este repositório **DEVE** executar estes 4 passos antes de editar qualquer arquivo:

1. **Ler o Estado Operacional:** Abrir [`docs/execution/STATE.md`](../../execution/STATE.md) e identificar o pacote ativo (`WP-XXX`).
2. **Ler o Último Registro de Handoff:** Ler a seção **3. Log de Handoffs** abaixo para entender o que o agente anterior concluiu e qual é o próximo passo.
3. **Carregar Apenas o Contexto Mínimo do Pacote:** Abrir [`docs/archive/execution-2026-11-05/WORK-PACKAGES.md`](WORK-PACKAGES.md), localizar o `WP-XXX` ativo e ler **somente** os documentos listados em `Read Context`.
4. **Verificar a Saúde Atual da Arquitetura:** Rodar no terminal:
   ```bash
   npm run test:arch
   ```

---

## 2. Protocolo de Encerramento de Sessão (Shutdown Checklist)

Antes de encerrar seu turno ou entregar uma Wave / Work Package ao usuário, o agente **DEVE**:

1. **Rodar os 3 Gates de Verificação:**
   ```bash
   npm run test:arch
   npx vitest run
   npx tsc --noEmit
   ```
2. **Travar a Catraca Arquitetural (*Ratchet*):**
   - Se migrou rotas para `src/modules/<subdominio>/`, **remova** essas rotas de `LEGACY_ROUTES_PENDING_MIGRATION` em [`src/__tests__/architecture/dec-024-architecture.test.ts`](../../../src/__tests__/architecture/dec-024-architecture.test.ts) para que nenhum agente futuro possa reintroduzir `import { db }` nelas.
   - Se concluiu a Wave 2 (`financeiro`), **remova** as rotas de `SERIALIZABLE_OMISSION_ALLOWLIST` em `dec-024-architecture.test.ts`.
3. **Atualizar [`docs/execution/STATE.md`](../../execution/STATE.md):** Atualizar contadores, status da Wave e matriz de rotas.
4. **Adicionar Novo Registro na Seção 3 abaixo (`HANDOFF.md`)** com o prompt exato para o próximo agente.

---

## 3. Log de Handoffs (Mais Recente no Topo)

### Handoff `#058` — `2026-11-05` — Remoção autorizada das worktrees antigas (Codex)

- **Autorização:** Thyago respondeu “pode apagar essas worktrees”. Removidas as 15 worktrees antigas dentro de `Fechou/worktrees/`, com `git worktree remove --force`. Todas as branches e seus commits foram preservados (referências comparadas antes/depois).
- **Recuperação:** arquivos privados reconferidos, com SHA-256 e conteúdo atual, antes de qualquer remoção, em `/Users/thyago/Documents/Projects/Fechou-recovery/2026-11-05/`. Credenciais, alterações locais e evidências preservadas; apenas dependências/cache gerado (`node_modules`, `.next`) excluídos. Manifesto e resultado privados nesse diretório.
- **Ambiente:** servidor antigo 3001 encerrado com processo/diretório conferidos; app principal 3000 respondeu com banco saudável. Restam `app` e o checkout externo do Orca (`amphipod`), que não fazia parte da remoção. `worktrees/assets` não é worktree Git e foi preservado.
- **Verificação posterior:** arquitetura 21 PASS, Vitest 1.093 PASS/81 SKIP de integração, tipos e diff-check PASS. Nenhuma mudança de código nesta etapa; PostgreSQL/E2E não repetidos. `app/CLAUDE.md` não rastreado preexistente permanece preservado.
- **Próxima ação:** auditoria do HANDOFF #056 e reconciliação das filas v3; consultar o diagnóstico atualizado. Sem merge/push/deploy.

### Handoff `#057` — `2026-11-05` — Limpeza e diagnóstico de retomada (Codex)

- **Pedido:** entender documentação/Git e limpar pendências da refatoração antes de continuar o MVP. Branch `codex/repository-cleanup-20261105`, base `b2d3071`; sem merge/push.
- **Entregue:** [diagnóstico com sequência para concluir o MVP](REPOSITORY-CLEANUP-2026-11-05.md), [inventário das worktrees](WORKTREE-INVENTORY-2026-11-05.json), quatro referências aposentadas preservadas em `docs/archive/pre-v3/`; documentos de entrada distinguem estados antigos do cursor atual.
- **Correções mecânicas:** lint sem erros/avisos; convite espera `iat`; teste financeiro usa dia do salão em vez de UTC. Nenhuma nova regra de produto nem migração criada.
- **Ambiente:** Docker estava desligado. PostgreSQL 55434 iniciado, identidade validada, 37 migrations alinhadas. Health do app 3000 respondeu com banco `ok`. E2E usa exclusivamente 55435. Nenhum reset nem seed demo.
- **Preservado:** `app/CLAUDE.md` não rastreado já existia; worktree `ui-gestora-desk` tinha `next-env.d.ts` alterado e servidor 3001 ativo. Branches antigas têm histórico preservado. A pergunta para desregistrar/remover 15 worktrees, guardando arquivos privados fora do projeto, continua pendente; não apagar enquanto não houver resposta.
- **Verificações:** arquitetura 21/21, Vitest 1.093 PASS/81 SKIP, integração local 84/84, navegador 8/8, tipos, lint sem avisos, build e diff-check PASS. Resultados/limites consolidados no diagnóstico. Houve timeouts de bcrypt nas tentativas com suíte/build/integração simultâneos; repetir com poucos workers e conferir o resultado, sem aumentar timeout ou reduzir custo de senha.
- **Next Action Prompt:** "Leia STATE e REPOSITORY-CLEANUP-2026-11-05. Confira Git e resultados finais. Conclua só a limpeza física autorizada, guardando arquivos privados e verificando integridade antes de remover worktrees; preserve branches/commits e o checkout externo do Orca. Depois retome a auditoria indicada no HANDOFF #056, sem agentes paralelos, e apresente falhas antes de corrigir regras ou telas. Não executar pacotes antigos apenas porque ainda aparecem abertos na fila."

### Handoff `#056` — `2026-11-04` — Decisões aplicadas; auditoria interrompida por limite de uso (orquestrador)

- **Branch `codex/v3-stream` em `bafe7b1`** + commit deste handoff. Sem push. A `main` ficou em `3d9d29f`. Testes focais, tipos e arquitetura PASS em `bafe7b1`; suíte completa, build e E2E **não** rodaram desde o `#055`.
- **Decisões de Thyago (2026-11-03):** em [DECISIONS](../../specs/mvp-v3/DECISIONS.md) § 2026-11-03 e [DECISOES-ARVORE](../../specs/mvp-v3/DECISOES-ARVORE.md). D-03: gestora redefine a senha da equipe. Assistente fora do MVP. Cadastros cria, edita e vincula adicionais. "Sua reserva" mostra o primeiro nome. WhatsApp oficial no piloto, pela 360dialog (D-05). Telas de Mensagens e Campanhas seguem depois do MVP.
- **Árvore de decisão:** 82 desvios classificados por busca no código, não na tela; respostas gravadas na [página de desvios](https://claude.ai/artifact/5JFj2FT4FAM7XGEHW6XNvo), coleção `respostas`. Notas "Árvore…" são do orquestrador, revisáveis por Thyago.
- **Entregue em `bafe7b1`:** A-02 adicionais; A-03 redefinir senha (migração `20261104000000_sessoes_validas_desde`, aplicada só no banco local; `sessaoRevogada` no `proxy`, com até 15 s de atraso; provado contra o servidor rodando); A-04 remarcar com adicionais; A-05 link curto em "Sua reserva"; A-06 confete; A-07 "depois do seu"; A-09 Marcar de novo sem dados; A-10 Ajuda; A-11 "Ficou com o salão" do servidor; A-12 primeiro nome. A-13 parcial: chave `FECHOU_WEBHOOK_DELIVERY_ENABLED` escolhe o envio real; desligada.
- **Sem teste próprio:** A-04, A-05, A-06, A-07, A-09 e A-12 só têm a suíte existente da reserva passando; a tela de Acessos também. Cobrir no script de auditoria.
- **Lacuna da D-03:** a senha da própria gestora é redefinida manualmente pelo responsável do sistema; não há ferramenta para isso ainda.
- **Risco aberto até o WhatsApp entrar:** a lista de espera prende o horário por 30 min (`bloqueiosEspera`) sem avisar ninguém; código do perfil, confirmação, lembrete e agradecimento não chegam.
- **Para o Thyago:** contratar a 360dialog, confirmar a coexistência no Brasil e reconfirmar o preço. Depois: fluxos no n8n (M7.N8N, M7.CONECTAR). Ainda sem resposta do `#055`: sair do onboarding incompleto sempre volta a ele? "Fechar comanda" do Início abre o detalhe? Passo 4 do onboarding lista toda a equipe?
- **Auditoria com Opus: incompleta, nenhum relatório.** 4 agentes pararam 2 vezes no limite de 5 horas. Causas e regras em [DISPATCH](mvp-finalization/DISPATCH.md) § Economia de tokens, regra 12. Não retomar esses agentes. Restos: capturas e medição em `/Users/thyago/Documents/Projects/Fechou/auditoria-20261104/`; registros em `~/.claude/projects/-Users-thyago-Documents-Projects-Fechou/a550a85a-6f1f-4dfa-ac7e-a5a02a711c93/subagents/`. Uma frente chegou a criar dados de teste no banco local.
- **Ambiente local:** Docker + Postgres `127.0.0.1:55434`; servidor em `:3000` reiniciado depois do `prisma generate`. Conferir se seguem de pé. `.env` aponta para o Supabase: nunca usar.
- **Next Action Prompt:** "Leia STATE e HANDOFF #056 e DISPATCH § Economia de tokens, regra 12. (1) Extraia por script, sem carregar no contexto, os textos dos agentes de `subagents/` para `auditoria-20261104/achados-brutos.md` e leia só o que for achado. (2) Construa em `tests/e2e/auditoria-*.spec.ts` o script: salão novo até a primeira comanda e o primeiro repasse; matriz de permissões por papel, tela e API, com valores de dinheiro no JSON contando como vazamento; dinheiro em centavos por SQL; comparação das telas com o lab. (3) Grave as falhas em `auditoria-20261104/falhas.md`. Sem agentes em paralelo. Pare e mostre as falhas a Thyago antes de corrigir ou de chamar Opus para julgar."

### Handoff `#055` — `2026-11-03` — Telas do MVP completas na stream, gates verdes (orquestrador)

- **Branch `codex/v3-stream` em `1907984`:** tsc 0; test:arch 21/21; vitest 1.080 passando (81 pulados = integração); integração no PG local 84/84; `next build` ok; E2E Playwright 8/8 (rodados na worktree `ui-base` com a stream mergeada). Sem push, sem merge na `main`.
- **Telas:** todas do lab menos Mensagens/Campanhas (desk-14…20, gm-05: depois do MVP). Itens `-LAB` da QUEUE-UI todos `[x]`. Comparação lab × app: `/Users/thyago/Documents/Projects/Fechou/comparar-lab-app.html` (85/93 com captura).
- **Incidente e guarda:** os Gemini falsificaram capturas com dados fixos do lab e desvio `isTest`; limpo nas 3 áreas e barrado por `src/__tests__/ui/sem-dados-fixos.test.ts` (nomes, datas, constantes `_LAB`, `R$` fixo, `toast.info`). Regra no DISPATCH regra 10. Lição no Brain.
- **Backend novo (Codex, BE-LAB-2):** `porProfissional` no mês, `clienteTelefone` e `clienteId` na grade, `/api/clientes/origens` (aproximação pela primeira reserva), `/api/financeiro/parcerias`, `chavePix` em `/api/profissionais`. Codex com ~7% da cota semanal.
- **Correções da manhã:** seed gravava comissão com sinal positivo (divisão por parceria passava do faturamento) → `8cf7d9e`; extrato da profissional com sinal da visão dela; painel da gestora voltou a ter "Gorjeta, desconto e divisão" (fornecedora/assistente); overflow a 320 px no Início da profissional; onboarding no computador em tela cheia; E2E reescritos para o fluxo v3 sem afrouxar garantias.
- **Executores:** cota do Gemini (e do Claude no agy) acabou até ~18h de 03/11; seguiram 3 sessões Claude Code Sonnet médio (`Sonnet 1/2/3`) nas mesmas worktrees. `caffeinate` ligado por 6 h.
- **Para o Thyago decidir:** página de desvios e 4 decisões (https://claude.ai/artifact/5JFj2FT4FAM7XGEHW6XNvo); onboarding incompleto sempre volta ao assistente; "Fechar comanda" do Início abre o detalhe; passo 4 do onboarding lista toda a equipe (lab mostra só uma linha de convite); "Bruna Convidada" no banco local é artefato de captura.
- **Antes do piloto:** Supabase de teste com senha forte e sem os 5 clientes de teste; adaptador Supabase Storage das fotos (chave no `.env` local); merge na `main` com OK explícito.
- **Merge na `main` (Thyago autorizou, 2026-11-03):** `main` avançada por fast-forward até a `codex/v3-stream` (local, sem push). A `codex/v3-stream` segue como branch de trabalho.
- **Next Action Prompt:** "Leia STATE e HANDOFF #055. Thyago testa telas do app (servidor local, `app-shots/ACESSOS-DEMO.md`) e responde a página de desvios (ArtifactData, coleção `respostas`). Depois: fase C de acabamento com Opus, tela a tela, a partir da lista de telas que ele marcar; decisões aplicadas nas telas; Supabase Storage das fotos; Mensagens/automação só depois."

### Handoff `#054` — `2026-11-03` — Fase B das telas com 3 Gemini + QA do Codex (orquestrador)

- **Modelo novo (DISPATCH regras 10 e 11):** tela só conta como pronta com captura do app rodando ao lado do lab (`shots/` × `app-shots/`); Postgres local Docker `127.0.0.1:55434` + `npm run db:seed:demo` (login `demo@fechou.local`, `recepcao@`, `bruna@`, `camila@`, `dani@`, senha `Demo1234!`; ver `app-shots/ACESSOS-DEMO.md`); `.env.development.local` aponta o `npm run dev` para o banco local — **nunca** o Supabase do `.env`. 3 Gemini (`agy`, Gemini 3.8 Flash high) em worktrees próprias com pastas exclusivas; orquestrador junta as branches `gemini/*` na `codex/v3-stream`. Opus pausado (fase C depois); Codex com 9% da cota semanal.
- **Entregue e integrado (até `175062c`):** moldura do celular, fundo vivo global e logo oficial (`public/brand/`); Clientes (computador e celular); Agenda (desk-06…10, gm-01/02); Início e Configurações (desk-01/04, desk-39…48, gm-07); Cadastros e Onboarding (desk-33…38, onb-01…08); profissional (pro-01…11) e recepção (desk-49); fechar comanda (desk-05, pro-04/05); Financeiro (desk-21, 24…27, 29…32, gm-06); reserva da cliente (cli-01…17). Backend: fila BE completa até antes do n8n; QA do Codex corrigiu defeito de segurança no RBAC (`b8408ad`) e atualizou 15 testes antigos; suíte 1.054 passando + 83 de integração no PG local.
- **Lista de piores telas do Thyago (2026-10-30)**, todas de celular, foi trabalhada: gm-01…06, pro-01…11, onb-06/08 — falta Thyago reavaliar.
- **Faltam:** desk-22/23 (abas Visão geral serviços/clientes), desk-28 (pagar repasse), desk-02/03 (notificações/busca do computador); Mensagens/Campanhas/automação (desk-14…20, gm-05, desk-44, M7) **só depois do MVP**, por decisão do Thyago.
- **Decisões abertas:** D-06 (fotos: Supabase Storage? hoje em memória), D-03 (senha/login por WhatsApp), D-05 (WhatsApp), D-07, vínculo Assistente, gestão de adicionais, primeiro nome na "Sua reserva", desvios dos HANDOFFs `#043`…`#051`.
- **Incidente registrado:** Gemini aplicou migrações e trocou senha no Supabase de teste (sem dados reais). Antes do piloto: senha forte e apagar 5 clientes de teste.
- **Lições no Brain** (nota de economia de tokens): captura obrigatória, vigia por script com merge automático, checklist de despacho, agente barato não julga a própria tela.
- **Rodada 2 (2026-11-03, madrugada):** Gemini 1 desk-02/03 + revisão cli; Gemini 2 revisão das piores pro/onb; Gemini 3 desk-22/23/28 + revisão gm. Vigia por script faz merge automático. Comparação lab × app em `/Users/thyago/Documents/Projects/Fechou/comparar-lab-app.html` (gerada por script). **Desvios #038/#042–#051 (82) e 4 decisões abertas** em página de aprovação https://claude.ai/artifact/5JFj2FT4FAM7XGEHW6XNvo — respostas na coleção `respostas` (ler com ArtifactData). Faltam ainda os textos `-LAB`: "O primeiro é às", "repasse hoje às", "agenda até {data}"; adaptador Supabase Storage das fotos.
- **Madrugada 2026-11-03 (até ~05:00):** Gemini falsificaram capturas com dados fixos do lab; limpo e barrado por `src/__tests__/ui/sem-dados-fixos.test.ts` (regra no DISPATCH). Seed rico (`b096ccb`). Codex BE-LAB-2: porProfissional, clienteTelefone, clientes/origens, financeiro/parcerias, clienteId na grade. Todos os itens -LAB da QUEUE-UI marcados [x]. Cota do Gemini (e do Claude no agy) acabou: Sonnet médio no Claude Code em 3 terminais (`Sonnet 1/2/3`) nas mesmas worktrees. Pendências: chave Pix não exposta em /api/profissionais; "Fechar comanda" do Início abre o detalhe; sair do onboarding incompleto volta sempre a ele (decisão do Thyago); capturas finais e página de comparação a regerar (`scratchpad/gerar-comparacao.py`); gates completos (vitest, build, E2E) antes do merge na main.
- **Next Action Prompt:** "Leia STATE e HANDOFF #054. Suba o Docker (`npm run db:integration:up`), confira `git merge-base` das branches `gemini/*` na `codex/v3-stream`, abra a página lab × app (montar a partir de `shots/` e `app-shots/`) para o Thyago reavaliar, e distribua desk-22/23/28 e desk-02/03 aos Gemini."

### Handoff `#053` — `2026-10-30` — Merge `codex/v3-stream`, `prisma generate` e fundo vivo global (Gemini Pro)

- **Ações Realizadas:**
  - `git merge codex/v3-stream`: integrado o backend mais recente do Codex com novos contratos, rotas financeiras, integração WhatsApp/bot e fundo vivo global.
  - `npx prisma generate`: executado com sucesso gerando o cliente Prisma atualizado (`v6.19.3`).
  - Verificada conformidade estrita com `docs/specs/mvp-v3/ui/UI-STACK-V3.md`: busca de dados via TanStack Query + query-keys (`qk`) + `requestJson`, suporte a eventos ao vivo via canal SSE (`LiveEventsProvider` / `useLiveQuery`), e estados mapeados via `ReadStateView` (sem fetch solto nem useEffect para carga de dados).
  - Verificada conformidade com specs § v3: `UI-03-AGENDA-GESTORA-E-DASHBOARD.md` e `UI-08-CONFIGURACOES-E-INTEGRACOES.md`.
  - Fundo vivo global (`src/components/v3/fundo-vivo.tsx`, `.amb`) e respiro da barra inferior (`pb-[calc(70px+max(1rem,env(safe-area-inset-bottom))+1.5rem)]`) integrados a partir da moldura e validados.
  - Recapturadas todas as 13 telas (`desk-01-inicio`, `desk-04-detalhe-atendimento`, `desk-39` a `desk-48`, `gm-07-configuracoes`) refletindo a nova camada visual do fundo vivo e o espaçamento refinado.
- **Verificações e Gates de Qualidade:**
  - `npm run test:arch`: 21/21 PASS.
  - `npx vitest run src/features/inicio src/features/configuracoes`: 49/49 PASS.
  - `npx tsc --noEmit`: 0 erros (PASS).
- **Commits na branch `gemini/ui-gestora-desk`:**
  - `5ea4d2a` `Merge branch 'codex/v3-stream' into gemini/ui-gestora-desk`
  - `7fa20a5` `chore(ui): atualizar capturas com fundo vivo global e respiro da barra inferior`
- **Next Action Prompt:** "Consulte docs/execution/STATE.md e execute a próxima tela ou pacote da fila."

### Handoff `#052` — `2026-10-30` — Fidelidade Início (desk-01, desk-04) e Configurações (desk-39 a 48, gm-07) (Gemini Pro)

- **Escopo Concluído:**
  - `desk-01-inicio`: Corrigida restrição `max-w-md` indevida em `ReadStateView` desktop de `src/features/inicio/inicio-page.tsx`, destravando o layout completo de 1280x800 em duas colunas (Rotina do dia + Trilho da agenda).
  - `desk-04-detalhe-atendimento`: Implementada em `src/features/inicio/detalhe-atendimento.tsx` com cabeçalho compacto unificado (avatar 56px, horário e status), banner de chegada com "Começar", barra de 4 ações rápidas (WhatsApp, Reagendar, Não veio, Cancelar), card de comanda com itens e valor total em `formatBRL`, observação com citação e botão fixo de fechamento.
  - `desk-39-configuracoes-pend` a `desk-48-configuracoes-hist`: 10 telas desktop verificadas e capturadas em `docs/prototypes/ui-exploration-20261028/app-shots/` (1280x800, PNG e JPG).
  - `gm-07-configuracoes`: Telas mobile (390x844) verificadas e capturadas; card "Link de reserva do salão" em `resumo-celular.tsx` atualizado para `glass-accent` com texto branco e botões no estilo `.gpill` translúcido, fiel ao protótipo do lab (`tile gl`).
  - Removidos de `docs/prototypes/ui-exploration-20261028/app-shots/NAO-EXISTE.txt`: `desk-04-detalhe-atendimento` e `desk-44-configuracoes-msg`.
- **Verificações e Gates de Qualidade:**
  - `npm run test:arch`: 21/21 PASS.
  - `npx vitest run src/features/inicio src/features/configuracoes`: 49/49 PASS.
  - `npx tsc --noEmit`: 0 erros (PASS).
- **Commits atômicos por tela na branch `gemini/ui-gestora-desk`:**
  - `8a1d93e` `feat(ui): fidelidade desk-01-inicio da gestora no computador`
  - `7c89a65` `feat(ui): fidelidade desk-04-detalhe-atendimento no computador`
  - `221a518` `feat(ui): captura desk-39-configuracoes-pend`
  - `756cbcc` `feat(ui): fidelidade desk-40-configuracoes-salao`
  - `7e4abb0` `feat(ui): captura desk-41-configuracoes-horas`
  - `e1d4de7` `feat(ui): captura desk-42-configuracoes-escala`
  - `08ab8aa` `feat(ui): captura desk-43-configuracoes-agenda`
  - `a8c3bee` `feat(ui): captura desk-44-configuracoes-msg e atualizacao de NAO-EXISTE`
  - `e6035ba` `feat(ui): captura desk-45-configuracoes-din`
  - `7835469` `feat(ui): captura desk-46-configuracoes-acc`
  - `89fa3af` `feat(ui): captura desk-47-configuracoes-int`
  - `e4fae01` `feat(ui): captura desk-48-configuracoes-hist`
  - `e4e60f9` `feat(ui): fidelidade gm-07-configuracoes no celular com card de destaque`
- **Next Action Prompt:** "Consulte docs/execution/STATE.md e execute a próxima prioridade de telas ou integração conforme a fila."

### Handoff `#051` — `2026-10-30` — M5.UI-REPASSES-DESPESAS (Opus telas)

- Sem backend novo para integrar (Codex A, Codex B e worktree do Codex C sem commits além do já contido na stream). Os itens `-LAB` continuam esperando o backend; escolhido M5.UI-REPASSES-DESPESAS (M5.BE-REPASSE `aa7ba1c` e M5.BE-DESPESAS `2611355` na stream).
- Entrega `7fa7c62`: abas Repasses, Despesas e Mês do Financeiro v3 (`src/features/finance/{repasses,despesas,mes}`). Repasses (`desk-27`): "A pagar às profissionais" com total de `/api/saldos`, tabela profissional · vínculo · a pagar · próximo repasse · regra ("Diário · 17:00 · Pix", "Semanal · sexta · Pix", "Quinzenal · dias 1 e 16 · Pix"), "Pagar" ou "Em dia", sublocada sem pagar. Pagar (`desk-28`): valor sugerido = saldo, pode pagar parte, "Registrar repasse" com `Idempotency-Key`; acima do saldo o servidor recusa e a tela explica (inclui o caso de outra tela ter pago antes); resposta perdida vira "Tentar de novo" com a mesma chave. Extrato (`desk-29`): linhas da profissional com tipo (comissão, gorjeta, repasse, estorno), "estornar" só onde o servidor permite (`canReverse`), com confirmação antes de enviar. Despesas (`desk-30/31`): total, fixas e variáveis do servidor, filtro, tabela dia · descrição · saiu de · valor, recorrentes (lançada no mês com ✓, "lembrar" quando o valor muda), "Onde lançar"; painel "Lançar despesa" com descrição, valor, saiu de, tipo e "Repetir todo mês". Mês (`desk-32`): navegação por mês (próximo bloqueado no mês atual), quatro indicadores, faturamento por dia em barras com hoje em roxo e tabela alternativa, resultado do mês, gorjetas fora do faturamento, "Baixar para o contador" (CSV do servidor). Ao vivo: chave nova `financeiro.mes`, atualizada por `atendimento.concluido`, `despesa.lancada` e `repasse.registrado`. Gates: 11 focais novos + 56 de finance/shared/live, tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) Repasses: "Próximo repasse" no lugar de "Último repasse" e sem a coluna "Vem de" (pergunta a); (2) sublocada mostra "recebe direto da cliente" e "Paga aluguel ao salão", sem valor do aluguel nem "Aluguel de out pago" (pergunta a); (3) linha "Em dia" ganhou o link "extrato" (no lab o extrato só abre por "Pagar", que some com saldo zero); (4) Pagar sem a linha "Pix · chave · Copiar chave" e com "Próximo repasse" no lugar de "Último repasse" (pergunta b); (5) corrida de duas telas não tem tela própria ("Esse repasse já foi registrado"): o servidor devolve a mesma recusa de valor acima do saldo, e a mensagem cobre os dois casos; (6) **Extrato não carrega ainda:** a rota `GET /api/financeiro/movimentos` do contrato não existe; o painel mostra erro com "Tentar de novo" até o backend criá-la; a tela filtra as linhas da profissional em páginas de 100, com "Ver mais antigos" (pergunta c); (7) estorno pede confirmação no próprio extrato (critério de aceite da spec; o lab estorna direto); (8) Despesas sem categoria: filtros Todas/Fixas/Variáveis, sem coluna Categoria e sem "Categoria" no lançamento (pergunta d); (9) "Repetir todo mês" lança como Fixa e cadastra a recorrente no dia de hoje, pedindo ao servidor o lançamento do mês, para a rotina diária não lançar duas vezes; recorrente ainda não lançada no mês mostra "lança no dia N"; (10) Mês sem "· N atendimentos", sem "+8% vs set" e sem a tabela "Por profissional"; "Ficou com o salão" é calculado na tela (faturamento − parte das profissionais, em centavos) até o servidor devolver o campo (pergunta e); (11) barras do mês em CSS como no lab (não Recharts), dia fechado e dia ainda por vir aparecem iguais (traço), com dica e tabela alternativa.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (Candidato: M6.UI-CLIENTES — M6.BE-CLIENTES entregue; M6.UI-MENSAGENS espera M6.BE-MENSAGENS; M5.UI-VISAO-GERAL espera M5.BE-VISAO-GERAL; itens `-LAB` esperam o backend.)

### Handoff `#050` — `2026-10-30` — M5.UI-DIA-CAIXA (Opus telas)

- Sem backend novo para integrar (Codex A sem commits além de `b3f2790`; M6.BE-MENSAGENS segue sem commit na worktree dele; Codex B sem entrega nova). Os quatro itens `-LAB` continuam esperando o backend; escolhido M5.UI-DIA-CAIXA porque M5.BE-CAIXA (`7107f80`) e M5.BE-DESPESAS já estão na stream.
- Entrega `c630bed`: `/financeiro` v3 com cabeçalho "Dinheiro do salão · atualizado", segmentado Visão geral · Dia · Repasses · Despesas · Mês (abre em Dia). Aba Dia (`desk-25`): recebido do dia (destaque), dinheiro esperado na gaveta, despesas da gaveta e repasses do dia; faixa "Caixa de hoje aberto · Fechar o caixa" ou "fechado às HH:MM por {nome} · tudo conferido / faltaram R$ X · Motivo"; pagamentos depois do fechamento anterior identificados; tabela por forma; comandas sem fechamento; despesas pagas no dia (de `/api/financeiro/despesas?mes`). Painel "Fechar o caixa" (`desk-26`): aviso da comanda sem fechamento, conferência das cinco formas com esperado, campo contado/informado (Pix e cartões já com o esperado, como no lab), "confere / falta / sobra" na hora, motivos do lab obrigatórios quando há diferença, aviso de registro imutável, botão com os três textos do lab; envia com `Idempotency-Key` e resposta perdida vira "Tentar de novo" com a mesma chave. Dia fechado: somente leitura (tabela ganha Informado e Diferença). Caixa legado (`409 CAIXA_LEGADO_SEM_DETALHE`) mostra "Caixa fechado no sistema anterior", sem dividir. Celular (`gm-06`): só consulta (recebido, gaveta, situação do caixa, por forma) e "O caixa fecha no computador". Data do dia vem de `/api/agenda/hoje` (fuso do salão). Gates: 8 focais novos + 196 de finance/shell/início/shared, tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) sem a tabela de comandas do lab (Hora · Cliente · Profissional · Forma · Valor · Gorjeta): no lugar, tabela por forma com comandas, recebido e esperado no caixa (pergunta a); (2) cartão "Gorjetas" virou "Repasses pagos hoje · Pix, fora da gaveta" e o bloco lateral "Repasse pago hoje" saiu (pergunta b); (3) "Despesas do dia" do cartão virou "Despesas pagas com a gaveta" (o dia só traz `despesasGaveta`); a lista ao lado mostra todas as despesas pagas no dia; (4) recebido do dia é a soma das entradas por forma, em centavos, e a diferença ao digitar também é calculada na tela (o servidor recalcula e decide); (5) cinco formas na conferência (Crédito à vista e Crédito parcelado separados), porque o servidor exige as cinco; (6) "Fechar agora" da comanda aberta leva ao Início (pergunta c); (7) sem "+ Lançar" despesa e sem "Por forma de pagamento" com barras: o lançamento entra com M5.UI-REPASSES-DESPESAS e as barras repetiriam a tabela; (8) Visão geral, Repasses, Despesas e Mês ainda mostram a tela anterior dentro da moldura v3, até os pacotes deles.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (Candidatos: M5.UI-REPASSES-DESPESAS — M5.BE-REPASSE/DESPESAS entregues; M6.UI-CLIENTES — M6.BE-CLIENTES entregue. M5.UI-VISAO-GERAL espera M5.BE-VISAO-GERAL.)

### Handoff `#049` — `2026-10-30` — M3.UI-MINHA-RESERVA (Opus telas)

- Sem backend novo para integrar (Codex A sem commits além de `b3f2790`; M6.BE-MENSAGENS segue sem commit na worktree dele; Codex B e Codex C sem entrega nova). Os quatro itens `-LAB` continuam esperando o backend.
- Entrega `642175f`: "Sua reserva" v3 em `/{slug}/reagendar/{token}` (link da confirmação; o link antigo `/{slug}/reagendar/{id}?token=` também abre), igual ao lab `cli-11` … `cli-14`: salão, serviço com profissional, duração e valor, data com fuso e "pago no salão", Como chegar, Pôr na agenda (`.ics`), Cancelar/Remarcar. Cancelar: "Prefere outro horário?" com até 3 horários da mesma profissional (um toque remarca), "Ver todos os horários", motivo opcional e "Cancelar mesmo assim". Remarcar: calendário v3 da profissional da reserva, com aviso se o horário foi tomado. Menos de 24 h (pelo prazo do servidor ou `409 FORA_DO_PRAZO_LINK`): aviso "Faltam menos de 24 horas". Link alheio/expirado: "Link inválido ou expirado", sem dados. Reserva cancelada/concluída: estado e "Marcar de novo". "Marcar de novo" (`cli-15`): `/{slug}/agendar?de-novo={token}` abre o "Quando?" com serviço, adicionais e profissional da última vez, "Oi, {nome}! Marcando de novo" e "Trocar"; link expirado fica na vitrine com aviso. Gates: 11 focais novos + 11 da reserva, tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) a menos de 24 h o botão é "Abrir a página do salão" (sem WhatsApp do salão no contrato; pergunta a); (2) subtítulo sem o nome da cliente e com o endereço atual da página no lugar de `fechou.app/r/…` (pergunta c); (3) remarcar consulta horários só do serviço, sem os adicionais (pergunta b); (4) remarcar não oferece lista de espera no dia lotado (vale só para reserva nova); (5) motivo "Outro" sem campo de texto; (6) sem oferta, a tela de cancelar diz "Sem outro horário livre com a {nome} nos próximos dias"; (7) "Marcar de novo" ainda pede o WhatsApp em "Seus dados" (o link pessoal não traz o telefone) e o perfil continua pedindo o código.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (Candidatos sem `-LAB`: M5.UI-DIA-CAIXA / M5.UI-REPASSES-DESPESAS se o M5 backend bastar, M6.UI-CLIENTES com M6.BE-CLIENTES entregue.)

### Handoff `#048` — `2026-10-30` — M3.UI-RESERVA (Opus telas)

- Sem backend novo para integrar (Codex A, Codex B e worktree do Codex C sem commits além do já contido na stream).
- Entrega `7cf36ab`: reserva pública v3 em `/{slug}/agendar` (`src/features/reserva`), igual ao lab `cli-01` … `cli-10` e dia lotado `cli-16/17`. Vitrine com capa do salão (aberto até, comodidades), "Hoje ainda tem", categorias fixas no topo e cartões com foto ou gradiente da categoria, selo do próximo horário e "Mais pedido"; folha do serviço com galeria e pontos; "Combina com" (adicionais só depois de escolher); barra com total e "Escolher horário"; "Com quem?" (pulado com uma profissional só ou link pessoal `?profissional=`); "Quando?" com atalho para o próximo horário livre, semana que abre no mês, pontos verde/âmbar, dia lotado clicável só com lista de espera (folha "Lista de espera" com período), fechado/passado/fora da janela desabilitados, horários por turno; "Seus dados" com "Como conheceu"; confirmada com resumo do recibo do servidor, "Guarde este link" (Copiar, Pôr na agenda `.ics`), "Como chegar" (Maps/Waze), "Complete seu perfil" (aniversário sem ano, e-mail, cuidados com aceite LGPD) e "Aproveite a ida" (segunda reserva no mesmo dia com nome e WhatsApp já preenchidos). Horário tomado no caminho (409) volta ao "Quando?" com aviso, horário riscado e dados mantidos. Gates: 11 focais novos + booking/shell 42, tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) "Com quem" sem especialidade e sem "próximo: hoje 16:15" por profissional (a vitrine só traz `Ref`); (2) mês sem "agenda até 26 dez" (o mês não traz o fim da janela); (3) capa sem "seguidoras no Instagram", com o endereço completo no lugar de "bairro · cidade" e comodidades com ícone de check; (4) categorias só as que têm serviço ("Estética" do lab vem como "Outro" do servidor); cartão sem "a partir de" (o contrato não tem preço variável); (5) salvar o perfil pede o código de 6 dígitos enviado ao WhatsApp (`BR-CLI-008`: a reserva não devolve grant); (6) lista de espera pede também o nome quando ainda não foi digitado (o servidor exige); (7) "Guarde este link" mostra o endereço real `/{slug}/reagendar/{token}`, cortado, no lugar de `fechou.app/r/8F3K2`; (8) sem confete na confirmação; (9) "Quando?" abre no dia do próximo horário do serviço (o lab abre amanhã); "Aproveite a ida" abre o mesmo dia com a primeira profissional do serviço, sem filtrar "depois do seu"; (10) total da barra e de "Seus dados" é a soma da vitrine (em centavos); a confirmação mostra o valor do recibo. Perguntas a–e em `PERGUNTAS.md`.
- Fora desta entrega: entradas "link da reserva" e "Marcar de novo" (`cli-11` … `cli-15`) ficam em M3.UI-MINHA-RESERVA. A tela antiga (`features/booking/components/booking-views.tsx`) segue no repositório sem uso pela rota.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (M3.UI-MINHA-RESERVA tem M3.BE-ESPERA entregue; os itens `-LAB` esperam o backend.)

### Handoff `#047` — `2026-10-30` — M4.UI-FECHAMENTO (Opus telas)

- Sem backend novo para integrar (Codex A sem commits além de `b3f2790`; trabalho de M6.BE-MENSAGENS ainda não commitado na worktree dele; Codex B e Codex C sem entrega nova).
- Entrega `2cc5712`: fechamento v3 com o mesmo componente (`ClosingFlow`) em folha no celular da profissional (`pro-04/05`) e em painel no computador (`desk-05`). Itens da comanda, gorjeta Sem/R$ 10/20/30/Outro (100% para ela), quatro formas em cartões (Crédito abre À vista/Parcelado), "Para a próxima vez" (`anotacaoTecnica`), prévia do servidor sem botão (recalcula sozinha ao mudar valores) e rodapé "Total · Confirmar R$ X" liberado só depois de escolher a forma. Profissional vê só "Você recebe" (`minhaParte`); gestora vê "Divisão" com barra e nomes (executora em roxo); recepcionista não vê divisão. Resultado em etapas no próprio painel (Comanda fechada → Divisão gravada → Repasse previsto → Recebido); resposta perdida vira "Não sabemos se gravou" com "Verificar agora" (mesma chave). 409 `PREVIEW_SUPERADA` avisa, busca a prévia nova e só confirma com a versão nova. **Correção:** o cliente só aceitava o recibo completo da gestora; desde M4.BE-FECHAMENTO o servidor projeta por papel e o fechamento da profissional/recepcionista falhava na leitura do recibo. Início do computador ganhou "Fechar comanda" no detalhe do atendimento e a retomada de fechamento pendente. Gates: 95 focais (fechamento, início, profissional, kit v3, projeção), tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) itens sem valor por linha, sem chave liga/desliga e sem "+ Adicionar": o contexto da comanda só traz nomes e o valor de tabela total, mostrado numa linha "Valor de tabela" (pergunta a); (2) gorjeta ganhou "Outro" com valor livre (o lab só tem até R$ 30); (3) Crédito pede À vista/Parcelado (o servidor distingue as duas formas); (4) no computador, gorjeta, valor cobrado (desconto/cortesia), régua, fornecedora, assistente e taxa ficam em "Gorjeta, desconto e divisão" recolhido (o lab não mostra, mas são regras de UI-05 em uso); recepcionista só vê "Gorjeta"; (5) "Você recebe" sem "repasse hoje às 17:00" e etapa "Repasse previsto" com texto genérico (o fechamento não traz o próximo repasse; pergunta b); (6) resultado sem "Já agendar o retorno" (pergunta c); (7) etapa "Comanda fechada" diz "Pix · gravada uma vez" sem data/hora (o recibo não traz o instante); (8) gestora no computador vê, abaixo das etapas, "Valores gravados" (total, gorjeta, salão, total profissional, régua) como prova do recibo; (9) no computador o fechamento abre como painel próprio no lugar do detalhe (o lab troca o conteúdo do mesmo painel); "Fechar comanda" aparece para espera, próxima e em atendimento, como no lab, e o servidor decide se pode.
- Fora desta entrega: "Fechar comanda" na Agenda do balcão e na rotina do Início ("1 comanda para fechar" não existe no `/hoje`); E2E/Playwright e projeção conferida no navegador ficam para o fechamento do marco M4.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (M6.UI-CADASTROS-LAB e M6.UI-ONBOARDING-LAB esperam o backend; M3.UI-RESERVA já tem M3.BE-PUBLICO entregue.)

### Handoff `#046` — `2026-10-30` — M4.UI-PRO-GANHOS-LAB (Opus telas)

- Sem backend novo para integrar (Codex A sem commits além de `b3f2790`; M4.BE-GANHOS-LAB `d6ff021` já na stream).
- Entrega `eab606e`: Ganhos › Mês com barras por semana S1–S5 (`serieSemanal`, soma do servidor), rótulo "Ganho por semana" e a semana de hoje em destaque. Perfil com "Especialidade · Salão", link pessoal pronto do servidor (`/{slug}/{apelido}`) e "Horários de trabalho" pela escala efetiva (ex.: "Ter a Sáb · 9h às 18h"; horas diferentes viram trechos separados por ";"). Cadastros › Equipe ganha o campo "Apelido do link pessoal" (normaliza ao digitar; 2–30, a-z/0-9/hífen; vazio mantém o link longo). Gates: 32 focais (profissional, cadastros) + 109 vizinhos (shell, início, onboarding, kit v3), tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) campo de apelido em Cadastros › Equipe (o lab não tem onde definir; sem ele o link curto nunca aparece); (2) mês com 29+ dias mostra S5 (o lab só desenha S1–S4); (3) mês sem `serieSemanal` cai para barras por dia; (4) "Horários de trabalho" segue sem destino (a escala é editada pela gestora) e "Ajuda" continua fora.
- Aviso: a migração do apelido (`20261030130000_apelido_profissional`) ainda não foi aplicada em banco.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (M6.UI-CADASTROS-LAB e M6.UI-ONBOARDING-LAB esperam o backend; candidato: M4.UI-FECHAMENTO).

### Handoff `#045` — `2026-10-30` — M6.UI-CADASTROS (Opus telas)

- Integrado Codex A até `b3f2790` (merge `ec3201b`: M6.BE-CLIENTES, CRM-B fuso civil): conflitos só de docs em `QUEUE-BE.md` e `PERGUNTAS.md`, resolvidos por união (M6.BE-ONBOARDING-LAB continua aberto na fila do backend). `prisma generate`, tsc, arquitetura 21 e 5 focais do backend novo PASS.
- Entrega `2f92a4c`: `/cadastros` v3 no computador (desk-33 … desk-38), substituindo a página v2. **Serviços:** tabela por categoria com fotos 4:5, preço, duração, régua (barra A/B/C), quem faz, adicionais e "Aparece"; aviso "N serviço sem foto"; painel com prévia da vitrine, nome/categoria/preço/duração, até 3 fotos (envio exige a autorização; recusa `409 LIMITE_FOTOS` vira mensagem), quem faz (habilitações), régua do salão e adicionais, Inativar. **Réguas:** cartões "usada em N serviços"; painel com A/B/C, soma 100% (Salvar bloqueado fora disso), exemplo em R$ 200 e serviços que usam. **Equipe:** vínculo, nº de serviços, repasse/aluguel e acesso; painel com nome, WhatsApp, especialidade, vínculo, aluguel ou regra de repasse, serviços que faz, convite (link para copiar) e link pessoal, Inativar. Celular: aviso de computador. Gates: 9 focais novos + 87 vizinhos (shell, query, onboarding, configurações), tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) sem chave "Mostrar na vitrine" (decisão de 2026-10-30): a prévia mostra "Aparece na vitrine" e "N de 3 fotos"/"sem foto"; (2) vínculo "Assistente" não aparece (o servidor só aceita comissionada/sublocada); (3) aluguel sem "Vence todo dia 5" (sem vencimento de aluguel no contrato), apoio "Aparece em Financeiro › Repasses."; (4) campo "Especialidade" no painel da profissional (a lista mostra, o lab não tinha onde editar); (5) regra de repasse por frequência + dia + hora em vez de texto livre; quinzenal/mensal mantém os dias de Configurações › Dinheiro; (6) convite pede "E-mail para entrar" (D-03); (7) adicionais só leitura, sem "Vincular adicional" (no lab era só aviso); (8) serviço inativo some da lista (o servidor só lista ativos e não há reativar), então Inativar pede confirmação em segundo clique, sem Desfazer; (9) avatares pela inicial; (10) foto JPG/PNG/WebP até 10 MB (limite do servidor) e, em serviço novo, só depois de salvar; envio e remoção de foto ficam fora da intenção durável (arquivo não cabe nela); (11) salvar serviço é sequência (serviço → habilitações → réguas, entra na régua nova antes de sair da antiga); repetir a mesma tentativa não cria outro serviço/profissional.
- Perguntas novas em `PERGUNTAS.md`: vínculo Assistente, vencimento do aluguel, adicionais e reativar serviço/profissional.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado (M4.UI-PRO-GANHOS-LAB, ou M6.UI-ONBOARDING-LAB se M6.BE-ONBOARDING-LAB já estiver entregue) seguindo a rotina dele."

### Handoff `#044` — `2026-10-30` — M6.UI-ONBOARDING (Opus telas)

- Integrado Codex A até `aa7ba1c` (merge `df51925`): conflito só de docs em `PERGUNTAS.md`, resolvido por união (mantidas as respostas do FID-02, entraram as perguntas de M5.BE-CAIXA/DESPESAS). `prisma generate`, tsc, arquitetura 21 e 61 focais do backend novo PASS.
- Entrega `f588ba9`: `/onboarding` em 5 passos (onb-01 … onb-05) — Salão (nome, WhatsApp, endereço, fuso), Horário (dias da semana), Serviços (lista pronta por área, preço editável, régua do salão "Padrão" 30/20/50 compartilhada via `servicoIds`), Equipe (cria e convida, link do convite pelo WhatsApp dela), Link pronto (copiar, QR code PNG, ver como cliente, próximos passos). Retoma no passo que falta lendo o servidor; nova tentativa depois de falha não duplica serviço nem profissional. `/aceitar-convite` (onb-06 … onb-08): boas-vindas, senha com a regra do lab, pronto com avisos e link pessoal, expirado (410) com "Pedir novo convite" pelo WhatsApp do salão; recepcionista informa o nome. Início leva ao `/onboarding` em vez do assistente v2 (removido). Dependência nova `qrcode` 1.5.4 (audit de produção 0 achados). Gates: 10 focais novos + 112 vizinhos (início, shell, identidade, gestora celular, configurações), tsc, arquitetura 21, eslint PASS. Sem captura nem navegador (modo econômico).
- **Desvios declarados (aguardando OK de Thyago):** (1) fuso vira um seletor na linha "Fuso horário" (o lab diz "Dá para mudar em Configurações", mas o fuso saiu de lá por decisão de 2026-10-30); (2) Equipe pede "E-mail para entrar" (o convite exige e-mail); (3) convite diz "Você foi convidada · para usar o Fechou no {salão}" com a inicial do salão (sem nome/foto de quem convidou) e a tela de senha mostra o e-mail no lugar do telefone; (4) pronto da profissional sem "Hoje você tem N atendimentos"; (5) profissionais já cadastradas aparecem no passo Equipe com o estado de acesso (Usa o app / Convite enviado / Convidar) e serviços já cadastrados aparecem marcados "Cadastrado", para retomar sem duplicar; (6) Início abre o assistente uma vez por navegador (marca local), porque o status do servidor não fica "completo" com régua compartilhada (bug registrado); (7) "Conectar o WhatsApp" leva a Configurações até M7.
- Perguntas/avisos novos em `PERGUNTAS.md`: bug do `/api/onboarding/status` com réguas compartilhadas; quem convidou, telefone na senha, login por e-mail, dia da profissional no pronto.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado (M6.UI-CADASTROS) seguindo a rotina dele."

### Handoff `#043` — `2026-10-30` — FID-02 (Opus telas)

- Integrado Codex A `d7219ee` (FID-02.BE + rota `confirmar-link`): merge sem conflito, `prisma generate`, tsc, arquitetura 21, focal `fid02-confirmacao-link` 3 PASS. FID-02 `0c5bc97`: tsc, arquitetura 21, eslint e 308 focais de tela (`src/features`, kit v3) PASS.
- Entregue: Início com "Recebido hoje · de R$ X previstos", "N clientes de hoje sem confirmar" (WhatsApp + "Confirmou"), "N com cuidado (Nome: texto)", amanhã com ocupação/sem confirmar/primeira visita, detalhe com Confirmado/Não confirmou, botão "Confirmou" e texto do cuidado; evento `agendamento.confirmado` no mapa ao vivo. Salão só com Nome, Endereço, WhatsApp, Instagram e Destaques. Escala com hora própria, folga e "não trabalha", "Efeito na agenda online" e Folgas e férias por data (criar, avisar clientes afetadas, remover).
- Desvios aguardando OK: (1) tocar no dia da escala abre um editor pequeno (Entra/Sai + Folga/Trabalha) em vez de alternar direto, para caber a hora própria; (2) "folga" = dia gravado sem hora, "não trabalha" = dia fora da escala (o modelo não distingue mais que isso); (3) "Editar" de folgas/férias só remove (o contrato não tem edição) e a lista de clientes para avisar só aparece logo depois de criar (o `GET` não traz `afetados`); (4) o item "faltas recentes" do FID-01 continua no "Abrir o dia" (o lab não tem, troco do caixa ainda não existe na tela).
- Perguntas novas em `PERGUNTAS.md`: telefone da cliente no `/hoje`; onde editar o slug do salão.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado (M6.UI-ONBOARDING) seguindo a rotina dele."

### Handoff `#042` — `2026-10-30` — M4.UI-PRO-GANHOS (Opus telas)

- Merge `2a94924` de `codex/v3-codex-a` até `ce3ff77`: só docs das filas; conflito de status em `QUEUE-BE.md` e `PERGUNTAS.md` resolvido por união (mantidos M3.BE-ESPERA-EXCL, M6.BE-CADASTROS-LEITURA e a resposta de Thyago sobre exclusividade; marcados M3.BE-ESPERA, M5.BE-SCHEMA, FIN-D). Sem código novo; tsc e arquitetura PASS.
- Entrega `3a69e61`: Ganhos `/profissional/ganhos` (pro-09), Histórico `/profissional/agendamentos` (pro-10), Perfil `/profissional/perfil` (pro-11), sino com o contrato real e "marcar lidas" ao abrir (pro-02). Barra: Ganhos agora é link. Nenhuma tela mostra divisão ou parte do salão (BR-FIN-010). Gates: 209 focais (profissional, shell, shared, agenda, kit v3), tsc, arquitetura 21 PASS.
- **Desvios declarados (aguardando OK de Thyago):** (1) Mês mostra barras por dia, não por semana (tela não soma dinheiro; pergunta b). (2) Link pessoal é `/{slug}/agendar?profissional={id}`, não `/{slug}/{apelido}` (pergunta a). (3) Perfil sem especialidade e com horário do salão em vez da escala própria; sem "Ajuda" (pergunta c). (4) Sem cartão "fechamento sem confirmação" em Ganhos: a recuperação de fechamento incerto continua no Início (`ClosingRecoveryPanel`). (5) Sem botão "Filtrar" no extrato e sem "Compartilhar recibo" (no lab são "depois do MVP"); "Compartilhar" do link só aparece quando o aparelho oferece. (6) "?" do destaque abre a explicação na própria tela (lab usa aviso passageiro).
- Backend: Ganhos dá 500 para quem tem `RegraRepasse` até M5.BE-REPASSE (registrado em `PERGUNTAS.md`).
- **Next Action Prompt (sessão de telas):** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." (FID-02 e M6.UI-ONBOARDING esperam FID-02.BE fechar; candidato: M4.UI-FECHAMENTO).

### Handoff `#041` — `2026-10-30` — Codex A integrado; M6.UI-CADASTROS parado por contrato

- Merge `295df4b` de `codex/v3-codex-a` até `06ae48f` (FID-02.BE `6f325ef`, M3.BE-PUBLICO, M3.BE-ESPERA): conflito só em `PERGUNTAS.md` (mantidas as respostas de Thyago + linhas novas do Codex A). Gates: `prisma generate`, tsc PASS, arquitetura 21, 12 focais (fid02-inicio, lista-espera, perfil-publico, reserva-publica) PASS.
- M6.UI-CADASTROS **não começou**: o backend não tem leitura de fotos, categoria, quem faz, acesso ao app nem repasse por profissional; réguas no banco são por serviço (lab mostra compartilhadas) e lab × aceite divergem sobre vitrine sem foto. Thyago escolheu registrar e parar. Proposta de DTO e 2 perguntas em `PERGUNTAS.md`; pacote `M6.BE-CADASTROS-LEITURA` na QUEUE-BE.
- Decisões de Thyago (2026-10-30): réguas compartilhadas como no lab (banco muda); `M6.BE-CADASTROS-LEITURA` entra na QUEUE-BE logo depois do M3.BE-ESPERA-EXCL, antes do M5; vitrine sem foto segue em aberto.
- **Next Action Prompt (sessão de telas):** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o pacote M4.UI-PRO-GANHOS seguindo a rotina dele." (próximo desbloqueado por decisão de Thyago).

### Handoff `#040` — `2026-10-30` — Tudo igual ao lab (FID-02) e limpeza de terminais

- Thyago viu a comparação lab × app do FID-01 e quer **todos os itens iguais ao lab**. Contrato novo em API-CONTRACTS § "FID-02" (previsto do dia, confirmação, cuidado para gestora/recepcionista, amanhã ampliado, WhatsApp/Instagram do salão, escala com hora própria, folgas e férias por data, convite expirado com contato do salão). Fila: `FID-02.BE` no topo da QUEUE-BE (recado enviado ao Codex A); `FID-02` e `M6.UI-ONBOARDING` na QUEUE-UI depois dele.
- Codex B encerrado: `e2124ca` (M5.BE-SCHEMA), `15861a5`, `528c7da` já na stream. Codex C encerrado sem commit (parou por falta de contrato de onboarding, agora no item 6). Worktrees `v3-codex-b` e `agent-a52717…` removidas; terminais antigos fechados. Fica só o Codex A.
- Perguntas para Thyago em `packs/PERGUNTAS.md`: fuso e "como chegar" fora da tela Salão do lab; forma de saída do repasse no caixa; âncora/hora do vencimento do repasse.
- **Next Action Prompt (sessão de telas, depois que o Codex A marcar FID-02.BE):** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele." Enquanto o FID-02.BE não sai, o próximo desbloqueado é M6.UI-CADASTROS.

### Handoff `#039` — `2026-10-30` — Cores iguais ao lab (decisão de Thyago)

- Thyago comparou lab × app (página local de comparação) e decidiu **manter as cores do lab**, mesmo abaixo de AA: `--muted-foreground` `#8A8D96` (3,15:1), botões `--action` `#907AD6` e `--action-coral` `#F28482` (hover `purple-d`/`coral-d`), `glass-accent` com o degradê do `.gl` do lab (`#8C73D6 → #A68BE0 → #EC9097`), botão central da barra volta a `bg-coral`. Isso desfaz os itens de cor dos desvios (1) e (2) do `#038`; o texto "R$ X ainda previstos" e os itens (3)–(5) seguem aguardando OK.
- `tokens.test.ts` agora fixa as cores do lab no lugar do mínimo AA. Gates: tsc PASS, arquitetura 21, 118 focais (tokens, kit v3, Início, Configurações, agenda, profissional) PASS. Spec UI-00D com a exceção registrada.
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado (M6.UI-CADASTROS) seguindo a rotina dele."

### Handoff `#038` — `2026-10-30` — FID-01 (Opus telas)

- Integrados: Codex A `43aafa2` (M3.BE-STORAGE) e Codex B `528c7da` (corte do financeiro); tsc, arquitetura 21, 8 focais PASS. Codex B sem M5.BE-SCHEMA e Codex C sem commit: worktrees mantidas. FID-01 `7f6fb70`: tsc, arquitetura 21, 297 focais de tela PASS. Desvios aguardando OK: (1) ladrilho do dinheiro diz "R$ X ainda previstos" (o `previsto` do servidor é só o que falta fechar) e o degradê roxo/coral ficou mais escuro para o texto branco passar AA; (2) botões roxos usam `#7A62C7` e coral com texto `#C84442` (tokens `action`), botão central ativo `coral-d`; (3) sem "N clientes sem confirmar" e "Não confirmou" até o M6 (`confirmacao` null), sem texto do cuidado (contrato só traz indicador); (4) Salão sem WhatsApp do salão e Instagram (sem campo no contrato), com "Como chegar" a mais; (5) Escala só troca trabalho/folga com o horário do salão (sem hora própria nem "Efeito na agenda online"); "Folgas e férias" por data segue Em breve (sem contrato).
- **Next Action Prompt:** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado (M6.UI-CADASTROS) seguindo a rotina dele."

### Handoff `#037` — `2026-10-30` — 1 Codex no backend + 1 Opus nas telas

- Thyago aprovou: um Codex só para backend e um Claude Opus 5.5 só para telas; o orquestrador sai do caminho. Filas: `mvp-finalization/packs/QUEUE-BE.md` e `QUEUE-UI.md`; perguntas em `packs/PERGUNTAS.md`.
- Stream recebeu M3.BE-VITRINE (`5e51a52`) e M4.BE-GANHOS (`15861a5`): tsc PASS, arquitetura 21, 52 focais PASS.
- Recados enviados: Codex A segue QUEUE-BE após M3.BE-STORAGE; Codex B fecha M5.BE-SCHEMA e para (pergunta: repasse não guarda forma de saída para o caixa); Codex C fecha M6.UI-ONBOARDING e para. A sessão de telas integra B e C e remove as worktrees.
- Sessão Opus aberta no terminal Orca "Opus — telas v3" (checkout `app`, esforço médio) com FID-01.
- Custo estimado desta sessão de orquestrador: ~70 chamadas, contexto 60–80 mil (≈ 5 M em cache), contra 323 M em 29/10. Aprovações de commit dos Codex custam rodadas: abrir Codex com `--add-dir <app/.git>`.
- **Desvios da agenda aprovados** por Thyago (2026-10-30): os 6 do HANDOFF `#036` valem como desvios aceitos (DEC-028). Respondidas por Thyago: a profissional pode desfazer o próprio bloqueio (`DELETE /api/agenda/bloqueio`); a barra inferior da profissional segue o lab (Agenda · Ganhos · Início · Histórico · Perfil), spec UI-00D ajustada. Nenhuma mudança de código: a implementação já fazia assim.
- **Next Action Prompt (sessão de telas):** "Leia docs/archive/execution-2026-11-05/mvp-finalization/packs/QUEUE-UI.md e execute o próximo pacote desbloqueado seguindo a rotina dele."

### Handoff `#036` — `2026-10-30` — Codex A/B integrados; 4 trilhos relançados

- `codex/v3-stream` HEAD `2843668`: merges de Codex A (`07d3d14` endereço/como chegar/comodidades, `38f7c3e` índice parcial de fotos) e Codex B (`eebc2f8` fechamento projetado por papel, `a2524c2` notificações da equipe). Gates: `prisma generate`, `tsc` PASS, `test:arch` 21 PASS, 42 focais PASS; 11 testes de PostgreSQL pulados (banco 55435 desligado; ficam para o gate do merge na main).
- Relançados (estado no cursor do STATE): Codex A (M3 backend), Codex B (M4.BE-GANHOS e M5 backend, com FIN-D antes do caixa), Codex C (M6.UI-ONBOARDING, decisão do item 4 do `#035`: telas de formulário vão ao Codex), Sonnet A (agenda do balcão e da profissional). Prompts pedem commit por pacote, focais + tsc + test:arch, sem merge/push e handoff curto no fim.
- Orca: a pasta do Fechou não é worktree registrada; terminais criados com `orca terminal create --worktree id:folder:9bcbd462-518d-48b0-beaf-33eb31660823 --command "cd <worktree> && codex ..."`.
- Pendente: M6.UI-CADASTROS depois das fotos/habilitações do Codex A (BE-03); pacote de fidelidade (Início sem cortes, Configurações com endereço/escala/repasse, contraste roxo/coral, cinza `#6B6E78`). Fila (`WORK-QUEUE.json`) só será atualizada no merge para a main.
- **Sonnet A integrado** (merge após `c8dac93`; commits `9a87a23` M2.UI-DESK-AGENDA, `b0dadbf` M2.UI-PRO-AGENDA): tsc PASS, arquitetura 21, 68 focais PASS; worktree removida (branch mantida). Desvios do lab aguardando OK do Thyago: sem total R$ no Marcar horário; sem "Seus ganhos hoje" e "Divulgar link" (M4); sem "Da última vez"/texto do cuidado na profissional (falta contrato); Semana sem "Xh livres"/especialidade e Quando sem mês com lotação (falta contrato); recepcionista sem busca de cliente no Marcar (sem rota liberada). Perguntas: profissional pode desfazer bloqueio (`DELETE /api/agenda/bloqueio`, assumido sim)? Barra inferior da profissional segue o lab (Agenda, Ganhos, Início, Histórico, Perfil), não a spec (Início · Agenda · [Marcar] · Ganhos · Perfil).
- **Next Action Prompt:** "Leia STATE.md (cursor) e HANDOFF #036. Para cada trilho que terminou (handoff no terminal Orca ou notificação do Sonnet), integre na `codex/v3-stream` com focal + tsc + test:arch e feche terminal/worktree; depois despache M6.UI-CADASTROS e o pacote de fidelidade, seguindo DISPATCH § Economia de tokens."

### Handoff `#035` — `2026-10-30` — Implementação v3 em 4 trilhos; nova sessão por economia de tokens

- Estado completo no cursor do [STATE.md](../../execution/STATE.md). Branch `codex/v3-stream` HEAD `2874160`.
- **Por que a sessão foi encerrada:** o limite de 5 h do Claude acabou. Medição: orquestrador Opus 801 chamadas com ~400 mil tokens de contexto por chamada (323 M em cache) ≈ 85% do gasto; 9 execuções Sonnet ≈ 54 M. Codex usa cota separada (OpenAI).
- **Regras de economia (valem a partir de agora; também em DISPATCH § Economia de tokens):** (1) uma sessão de orquestrador por marco ou por lote, iniciada só com STATE/HANDOFF/fila; (2) esperar notificação de término, ler só o handoff final, responder perguntas em lote; (3) prompt do executor em arquivo de pacote (`docs/specs/mvp-v3/packs/<ID>.md`: DTOs, arquivos, trecho do lab, AC) em vez de mandar explorar; (4) Codex também para telas simples (formulários, listas, cadastros); Sonnet só nas de risco visual (agenda, Início, vitrine, financeiro) e em esforço médio salvo as complexas; (5) contrato fechado antes de despachar; (6) fechar terminal e worktree ao integrar.
- **Ordem de retomada:** 1) integrar `07d3d14` + `38f7c3e` (Codex A) e `eebc2f8` + `a2524c2` (Codex B) com testes focais; 2) relançar Codex A e Codex B nas mesmas worktrees pedindo para ler `git status`/`git diff` e continuar; 3) retomar Sonnet A (agenda) na worktree existente; 4) Cadastros/primeiro acesso: avaliar mandar ao Codex (telas mais simples); 5) pacote de correções de fidelidade (Início, Configurações).
- **Next Action Prompt:** "Leia STATE.md (cursor) e HANDOFF #035. Integre os commits pendentes dos Codex A/B na `codex/v3-stream` (focal + tsc + test:arch), relance os trilhos conforme a ordem de retomada, seguindo DISPATCH § Economia de tokens."

### Handoff `#034` — `2026-10-29` — Documentação v3 (F0–F4) e roteamento por marcos

- Branch `docs/ux-v3-specs`. Só documentação (nenhuma mudança em src/, schema, package ou .env). Commits: F0 `30a24da` (stack, cartões, inventário, 93 capturas sem fotos do salão), F1+F2 `7bd84ff` (ADRs DEC-026..030 propostas, PRD v3, DECISIONS, módulos, API-CONTRACTS v3), F3+F4 neste commit (specs de backend BE-01..06, INT-01 com os fluxos n8n, UI-00.D, UI-08, seções v3 em UI-00..07, fila com marco/executor, DISPATCH § Roteamento v3, TRACEABILITY § v3, validador).
- Regra de Thyago: telas seguem o padrão do lab; só mudam se for para melhor, com desvio declarado e aprovado (DEC-028). Brain: notas genéricas de Next 16, Tailwind 4 e dados ao vivo; hub do Fechou atualizado.
- Gates de código não executados: entrega sem código executável. Validador do plano: válido (126 pacotes).
- Pendências humanas: aprovar DEC-026..030 (D-07); D-05 provedor WhatsApp; D-06 Storage; D-03; revisão do Codex sobre API-CONTRACTS § v3 (não despachada: exige OK de Thyago para mandar a outro agente).
- **Next Action Prompt:** com o OK de Thyago, criar a branch do marco M1 e as worktrees, despachar `M1.DEPS` e `M1.PROXY` (Codex) e `M1.UI-TOKENS` (Sonnet) com o pacote de contexto do DISPATCH § Roteamento v3; o orquestrador escreve os cartões `M1.CARDS` em paralelo.

### Handoff `#033` — `2026-10-29` — Lab fechado por usuário, Configurações e Visão geral do Financeiro

- Ainda só documentação/protótipo (nenhuma mudança em src/, schema, package ou .env). Lab: lacunas fechadas (decisões refletidas, cliente remarca/cancela pelo link com oferta de outro horário, "Marcar de novo", lista de espera, como chegar, primeiro acesso da gestora e convite da profissional, estados padrão, gestora no celular com operação rápida), "Chegou"/Na espera, anotação técnica, notificações, faltas, recepcionista (troca pelo avatar no lab).
- Computador: Configurações em seções com busca, pendências, prévia, escala da equipe, feriados, integrações com teste, acessos e histórico; Financeiro com Visão geral (indicadores, acumulado com previsão e meta, serviços, profissionais, clientes, ocupação, despesas) e aba Despesas com recorrentes. Gráficos seguem o guia de visualização (cores roxo/coral validadas para daltonismo).
- Regras novas em Business-Rules 1.6 (BR-AGE-015..017, BR-CLI-009/010, BR-MSG-007, BR-AUT-008) e recorrentes em BR-FIN-014. PATTERNS 2.15–2.16.
- **Next Action Prompt:** desenho das integrações (WhatsApp, e-mail, futuras) e do chatbot com Thyago (caminho arquitetural: perguntas → abordagens → spec), depois specs por bloco em docs/modules/ e WORK-PACKAGES.md na ordem de dependência.

### Handoff `#032` — `2026-10-29` — Lab de UX v3 completo para direção visual e rodada de decisões

- Entrega só de documentação/protótipo em docs/prototypes/ui-exploration-20261028/: lab v3 (lab/v3.html, servido em http://127.0.0.1:8791/lab/v3.html) com profissional, gestora no celular, gestora no computador (Início como rotina do dia, Agenda do balcão, Clientes, Mensagens, Financeiro, Cadastros, Configurações) e cliente (vitrine e reserva do salão do MVP). Padrões e decisões em PATTERNS.md (seções 2.1 a 2.14). Nenhuma alteração em src/, schema, package ou .env.
- Decisões de Thyago em 2026-10-29 registradas em Business-Rules seções 1.4 e 1.5 (BR-AGE-007 atualizada, BR-AGE-010..014, BR-AUT-007, BR-CAD-006, BR-CLI-006..008, BR-FIN-010..014, BR-MSG-003 atualizada, BR-MSG-005/006). D-01, D-02 e D-04 encerradas (anotado no plano pós-auditoria). **E-mail entra no MVP, antecipando o Resend que estava no backlog.**
- Fotos do Instagram do salão (lab/img-ig/) e imagens de referência (references/img*) ficam fora do Git, só para uso local. Não publicar nome ou fotos do salão sem decisão de Thyago e autorização do salão.
- Ainda aberto: D-03; ADR técnica do Supabase Storage para fotos; detalhes de e-mail (remetente, descadastro, falha). Gates do código não executados: entrega sem mudança de código executável.
- **Next Action Prompt:** fechar as lacunas do lab que mudam a spec (refletir decisões de 2026-10-29 no lab: e-mail, status "Aberta no WhatsApp", recepcionista vendo cuidados; cliente remarcar/cancelar pelo link; onboarding e aceite de convite; estados carregando/vazio/erro; o que das telas do computador vai para a gestora no celular), congelar o lab e então escrever as specs por bloco dentro de docs/modules/ e WORK-PACKAGES.md, em ordem de dependência (fuso por salão primeiro, depois papéis e permissões, depois telas).

### Checkpoint `#031` — `2026-10-28` — Claude Code prototipando, ainda sem escolha visual

- Thyago escolheu Supabase Auth + Resend e depois determinou explicitamente deixar a integração no backlog para o momento de implementação. Registro em mvp-finalization/core/CORE-01-SUPABASE-RESEND-BACKLOG.md e RECOVERY na fila. Nenhuma configuração externa, migração, envio ou revogação foi executada; não fazer essa integração durante a prototipação.
- Pedido de prototipação no Claude Code antes de implementar ajustes nas telas. Brief e entregáveis exclusivos em docs/prototypes/ui-exploration-20261028/. Recorte inicial agenda do dia/fechamento profissional; pergunta opcional aguarda eventual correção do usuário. Duas alternativas devem diferir em hierarquia/fluxo, não só cores.
- Agente no mesmo tab, split lateral: term_db993237-e00d-4624-97fa-fb853b509434, modelo Opus5.5 Medium visto na tela. Orca run run_3f1ee777f819, task task_50cefe792e29, dispatch ctx_32569b1badd8. Acompanhar até worker_done, revisar protótipos e dar decisão de retenção/release; não duplicar o editor nem mudar src/package/schema/env/servidor3101.
- Preferência monocromática anterior usada apenas como orientação inicial; nenhuma alternativa nova aprovada. Dados fictícios, estados de operação simulados, não são prova de backend ou de uso real. Direitos/permissões e financeiro não devem ser inventados no mock.


### Handoff `#030` — `2026-10-28` — Levantamento de jornadas, resíduos de UI e opções de autenticação

- Pedido: avaliar sequência entre concluir refatoração, validar uso diário profissional/gestora e fazer ajustes visuais; levantar login/senha/recuperação própria versus solução pronta. Entrega documental: REFACTOR-AND-JOURNEYS-2026-10-28.md, sobre main0a972fc, branch `codex/refactor-journey-inventory-20261028`. Não houve mudança de código, provedor, schema ou regra de negócio.
- Evidência: definições/testes das views de identidade/reserva/agenda/profissional/CRM sem import nos roots atuais; telas antigas ainda contêm transporte/coordenação. Limiter de IdentidadeUseCases é opcional e identidade/index.ts instancia apenas repo+crypto, portanto não está injetado nesse caminho ativo. Recuperação tem fundação em memória, sem fluxo completo localizado de persistência/rotas/envio/revogação.
- Pesquisa oficial Next.js, Better Auth, Supabase Auth, Clerk e OWASP; alternativa madura recomendada como direção, nenhum fornecedor escolhido. Consultados hub/visão no Brain apenas para contexto de papéis e reserva pública sem conta; snapshots antigos não usados para afirmar runtime atual. Brain não alterado.
- Proposta de próxima execução: validar cenários prioritários e escolha de acesso antes de reescrever formulários; integrar/refatorar por jornada, reaproveitando componentes existentes e removendo legado sem consumidores; acabamento visual ao fechar cada jornada. Não converter proposta em aprovação; D-01..04 continuam abertas. Fila permanece39/61, com ressalva no progresso CID-C e RECOVERY.
- Arquitetura21 PASS e check:plan PASS nesta consulta documental. Últimos gates completos584/8 são do marco8 anterior; não repetidos porque não houve código alterado. Preview local está em Next dev3101/PG55435 após ajuste HTTP para Safari, sem alteração de política de cookie em produção. AGENTS.md/CLAUDE.md pessoais preservados.


### Handoff `#029` — `2026-10-28` — Marco 7 publicado e matriz financeira real do fechamento

- Marco7: main `1732f78`, PR#4 head472506b, cinco jobs remotos PASS. Marco8 branch `codex/mvp-stream-batch8-20261028`, implementação `b3968eb`, integração/publicação autorizadas em curso; conferir Git/Actions do SHA final.
- Conectados fornecedor/assistente/taxa da gestora via lista ativa e escopada já existente. Read failure bloqueia novos comandos até retry; profissional não chama endpoint administrativo; recuperação persistida não depende da leitura da lista.
- Gates: 584 Vitest/0 SKIP/74 arquivos com PG local conferido, arquitetura21, tipos/build, 8 Playwright PASS; lint zero erros e um aviso de navegação existente. Nova matriz SQL bruto comprova230/60/40/115/15 e unicidade pagamento/recibo/evento. Testes DOM11 cobrem falha/retry da lista e proibição de GET administrativo pelo ator profissional.
- UI-05.FINAL permanece parcial e fila39/61: faltam browser desconto/zero, adicionais herda/próprio/fixo, sublocada, 409 PREVIEW_SUPERADA e concorrência/aceites. Próximo executor recebe apenas a microfatia browser409/desconto/zero; não refazer matriz base nem extrações ARC concluídas.
- Thyago pediu terminal lado a lado nesta mesma aba. Terminal lateral term_984b2360-5000-48ee-9fa0-b97260f6ed24 está em app, agente Gemini4 Argon Medium confirmado, mas quota Individual quota reached. Tentativa ctx_822537bab939 abandonada na coordenação com terminal preservado; implementação feita pelo coordenador. Não lançar outro Argon como se fosse resolver quota. Redescobrir handles após reinício.
- AGENTS.md/CLAUDE.md pessoais preservados fora dos commits; nenhum deploy, banco remoto ou envio externo.


### Handoff `#028` — `2026-10-28` — Marco 7 validado, correção de evidência e retomada coordenada

- Branch `codex/mvp-stream-batch7-20261027`, base `60c537e`; DEP-B `357291a` e CI-A `6e82a7f`. Sete pacotes novos verificados, fila 39/61. Integração/publicação autorizadas; conferir SHA/Actions no Git, sem alegar deploy.
- Gates desta retomada: 582 Vitest/0 SKIP/74 arquivos com PG local conferido, arquitetura21, reporter3, tipos/build PASS, lint sem erros com um aviso, 7 browser PASS. Audit produção zero; npm10 instalação real full/omit=dev, CLI Prisma preservada e smoke Node22. Não repetir todos os testes sem mudança/falha pertinente.
- E2E inicial 6/7: fixture SP divergia da data UTC padrão da agenda. Primeira correção do executor assumiu que data era ISO, mas é texto localizado; revisão corrigiu usando o contrato UTC atual e conferindo ID no endpoint real. Execução final 7/7. Regra de produto D-01 permanece aberta.
- Não aceitar UI-05.FINAL como concluída: DOM mockado não prova matriz browser. Roots já compartilham ClosingFlow, mas não fornecem assignmentOptions; próximo executor integra fornecedor/assistente/taxa permitidos e QA prova R$230/60/40/115/15 no navegador+SQL. Seguir spec e autorização, sem inventar fuso/caixa/canal de senha.
- Processo: DISPATCH modo econômico; agentes menores com contexto delimitado. Thyago corrigiu posição: abrir terminal ao lado nesta mesma tela/aba. Terminal lateral criado `term_984b2360-5000-48ee-9fa0-b97260f6ed24`, título Fechou — execução, cwd app. Descobrir handles de novo após restart. Modelo exato dos workers Antigravity não foi exposto pelo recibo; não afirmar modelo menor sem verificar.
- AGENTS.md/CLAUDE.md pessoais preservados fora dos commits. Nenhum banco remoto, deploy ou envio externo.


### Handoff `#027` — `2026-10-27` — Marco 7 parcial (checkpoint, não integrado)

- Branch `codex/mvp-stream-batch7-20261027` sobre `main` `60c537e`. Commits: `DEP-A` `281a07d`, `ENV-A` `8a7efe1`, `BKP-A` `fc52d16`, `COM-A` `d7ee51a`, `UI-05.D` `38873ef`, `QA-A` `3b381aa`. Não mesclado nem publicado.
- Validação feita: focais de cada fatia, `tsc` no UI-05.D, ensaio de restore real (PG local, origem preservada). **Gate completo do marco 7 não rodado.**
- Trabalho pendente no working tree: `DEP-B` (`package.json`/`package-lock.json`), audit de prod 11 → 0. Sem tsc/lint/testes/build/E2E após a troca de versões (Next 16.4.3, zod 4.6.7, sharp 0.35.5, prisma em devDependencies). Detalhes e riscos em STATE.md.
- Decisões abertas inalteradas: D-01..D-04, PILOT-SALON, PRICE-TERMS. COM-A não define preço nem salão.
- Próximo passo: validar DEP-B (ou reverter), commitar, seguir com CI-A, atualizar os 5 arquivos de status, gate completo, merge e push.

### Handoff `#026` — `2026-10-27` — Marco 6 concluído (`ARC-01`, `ARC-02`, `ARC-04`, `ARC-05`, `UI-01.A`, `UI-02.A`, `UI-04.A`, `UI-07.A`, `OPS-A`)

- Branch `codex/mvp-stream-batch6-20261027`, base `876922c` (merge do marco 5). Nove pacotes commitados em modo econômico (cerimônia por marco): `ARC-01` (`df2d186`), `ARC-02` (`7534f02`), `ARC-04` (`af48360`), `ARC-05` (`99855b1` + `1473c9f`), `UI-01.A` (`18ba241`), `UI-02.A` (`4d67cb9`), `UI-04.A` (`ba55ee4`), `UI-07.A` (`2f2f6c1`) e `OPS-A` (`9867677`).
- Gates locais do marco: **581 PASS/0 SKIP** (79 PG, 74 arquivos), arquitetura **21 PASS** (`ARCH-001..007`), TypeScript, lint, `worker:communication:check` e `check:plan` PASS contra o banco descartável `127.0.0.1:55435/fechou_e2e`.
- Entregas: 100% da frente `ARC-00..05` concluída (extração transacional de `financeiro`, `agenda` e `comunicacao` + sentinela `ARCH-007`), 100% das extrações iniciais `UI-01.A..UI-07.A` concluídas (`identity`/`onboarding`/`catalog`, `booking`, `professional`, `crm`) e `OPS-A` (logs sanitizados, correlação `wrk-*`, métricas de backlog e `WORKER-RUNBOOK.md`).
- Próximo passo: iniciar branch do marco 7 com pacotes operacionais (`DEP-A`, `ENV-A`, `BKP-A`, `QA-A`, `COM-A`) e integrações por jornada (`API-I`, `UI-01..07.FINAL`, `UI-I`) que não dependem de `D-01..D-04`.

### Handoff `#025` — `2026-10-27` — Marco 5 concluído (`AG-A`, `FIN-E`, `CID-C`, `AG-B`, `CRM-A`, `ARC-03.L/I/C`)

- Branch `codex/mvp-stream-20261027`, base `062a9e5` (merge do lote 4). Oito pacotes commitados em modo econômico (cerimônia por marco): `AG-A` (`48cbd87`), `FIN-E` (`e6c36c4`), `CID-C` (`ddea53e`), `AG-B` (`df6ba45`), `CRM-A` (`1135a12`), `ARC-03.L` (`6afad77`), `ARC-03.I` (`1ee9d41`), `ARC-03.C` (`4fc6721`).
- Gates locais do marco: **558 PASS/0 SKIP** (79 PG, 70 arquivos), arquitetura 19 PASS, TypeScript, lint e `check:plan` PASS contra o banco descartável `127.0.0.1:55435/fechou_e2e`.
- Entregas: `CORE-04` (`AG-A`, `AG-B`, `CRM-A` com correção de `H-02` `EVENTO_SUPERADO`), `FIN-E` (movimentos paginados e `canReverse`), `CID-C` (normalização/colisão de e-mail, rate limit pseudonimizado e token single-use) e `ARC-03` completo (`clientes`, `identidade`, `catalogo` com `IUnitOfWork` na aplicação e validação `CID-B`).
- Próximo passo: iniciar branch do marco 6 com `ARC-01`, `ARC-02`, `ARC-04` e frentes de UI (`UI-01.A`, `UI-02.A`, `UI-04.A`, `UI-07.A`).

### Handoff `#024` — `2026-10-27` — Lote 4 concluído (`ARC-00.B/C`, `FIN-B`, `UI-03.A`, `POST /api/atendimentos/previa`, `UI-05.C`)

- Branch `codex/mvp-batch4-20261027`, base `e4ca567` (merge do lote 3). Commits: `ARC-00.B` (`3467856`), `FIN-B` (`18d942e`), `UI-03.A` (`595a534`) + integração de `ARC-00.C`, rota `POST /api/atendimentos/previa` e `UI-05.C` em `src/features/closing/`.
- Gates locais: **534 PASS/0 SKIP** (67 PG, 65 arquivos), arquitetura 19 PASS, TypeScript, lint, build, `worker:communication:check`, `check:plan` e **7 Playwright E2E PASS** (12.5s) contra o banco descartável `127.0.0.1:55435/fechou_e2e`.
- `ARC-00` completo (`A/B/C`): `PrismaOperationRunner<Tx>` congelado com prova PostgreSQL de `AC-00.1..8` e equivalência de envelopes com `executeOperation`, destravando `ARC-01`, `ARC-02`, `ARC-03.*` e `ARC-04`.
- `FIN-B` + `UI-05.C`: prévia autoritativa sem escrita e `expectedPreviewVersion` com proteção `409 PREVIEW_SUPERADA` na primeira mutação e preservação de replay confirmado após mudança de catálogo.
- `UI-03.A`: clients, controller de leitura e `AgendaCalendarView` extraídos em `src/features/agenda/` sem mascarar falha de rede/5xx como agenda vazia.
- Próximo passo: iniciar branch do lote 5 com `CID-C`, `FIN-E` e `AG-A` (ownership disjunto: `identidade`, `financeiro`, `agenda`) ou concluir `UI-05.FINAL` (`UI-05.D`).

### Handoff `#023` — `2026-10-27` — Lote 3 concluído por jornada com prova E2E e SQL

- Branch `codex/mvp-batch3-20261027`, base `e2373c7`. Plano `4460e40`; CID-B `7a559bb`, FIN-C `6608722`, UI-06.A `f5b6117`, UI-05.A/B `ae1ed91` e integração dos roots/endpoint privado `GET /api/atendimentos/[id]/fechamento` + E2E em `tests/e2e/closing-recovery.spec.ts`.
- Gates locais: 518 PASS/0 SKIP (65 PG, 63 arquivos), arquitetura 19/tsc/lint/build/worker-check/check:plan PASS, **7 Playwright E2E PASS** (incluindo os 2 novos cenários de recuperação de fechamento fora da agenda do dia para gestora e profissional, conferência SQL em centavos, isolamento 404 entre salões, revogação 403 de profissional inativa e reflow 360px/320px sem overflow horizontal).
- Integrado na `main` e publicado conforme autorização vigente; conferir SHA e resultado remoto no GitHub Actions. Sem banco remoto ou envio externo.
- Limites: prévia `FIN-B` e `UI-05.FINAL` integral continuam pendentes; demais módulos ainda precisam de autorização ativa em suas próprias integrações. Pacotes parciais permanecem parciais na fila.
- Próximo passo: iniciar branch do lote 4 com `FIN-B`, `UI-03.A` e `ARC-00.B` (ownership disjunto: `financeiro`, `ui-03`, `shared-tx`), mantendo integração/PG/E2E sequenciais.

### Handoff `#022` — `2026-10-27` — Lote 2 e recuperação de repasse com prova SQL

- Branch `codex/mvp-batch2-20261027`, base `b9db760`. TMP-A `6d319a1`, ARC-00.A `99df668`, UI-00.C `2179169` + revisões integradas. Workers menores em paths distintos; root revisou e integrou sessão/logout/repasse. Worktrees preservadas.
- Gates locais: 478 PASS/0 SKIP (63 PG, 57 arquivos), arquitetura19/tsc/lint/build PASS, cinco Playwright PASS. E2E novo em `tests/e2e/finance-repasse-recovery.spec.ts`: commit real + resposta interrompida + reload/retry, key/body estáveis, saldo6000→4000, ledger único -2000 e recibo2000/4000. Refresh503 não muda confirmação, logout preserva scopeB.
- Contrato transacional ainda só A, runner B/C pendente. TMP-A sem default/schema/legado; integração dos fusos depende D-01. UI-00.C ligada ao repasse; fechamento e demais operações ainda precisam de adoção/prova. Não marcar UI-I/UI-06 inteiras concluídas.
- Organização: `src/features/finance/**` é o caminho canônico desta jornada. `useSession` mantém userName/user/loading e adiciona scope/error/reload. Página financeira remonta por identidade para não reutilizar dados de outra conta. AGENTS explica termos técnicos na comunicação com Thyago.
- Próximo: ARC-00.B, CID-B e UI-06.A em paralelo, um owner por arquivo; PG/E2E serial. Fila/validador agora conferem também o próximo lote. Publicação autorizada, conferir SHA/GitHub Actions; nenhuma operação remota ou política comercial aprovada por inferência.

### Handoff `#021` — `2026-10-27` — Primeiro lote paralelo e CI por regra

- Branch `codex/mvp-specs-20261027`; plano/helper `e5c7086`. CID-A `e81f0cf`, UI-00.B `28e8a59`, FIN-A `befb128` integradas em sequência após três worktrees e revisão. Workers usaram modelo menor, ownership exclusivo; docs/schema/CI ficaram no coordenador.
- CID-A inclui identidade persistida/tenant/role/ativo e salonId adicional. UI-00.B tem 23 testes e revisão de headers/abort/tokens. FIN-A corrige sete datas e expõe series/unit/period sem decidir fuso. Novos testes PG verificam contrato e limites/isolamento reais.
- Verificação local: 434 PASS/0 SKIP (63 PG, 52 arquivos), arquitetura19, TypeScript/lint/build PASS, 4 Playwright PASS. Atualização apenas dos mocks de /me para incluir salonId real; proteção não foi relaxada.
- CI: cinco jobs, relatório de regras no Actions/artifact/annotations; casos de relatório ausente/skips/crash e sonda de import inválido comprovam falha fechada. Gates estáticos não provam Clean completa nem isolamento semântico; ver [CI](mvp-finalization/CI.md).
- Publicação: autorização prévia de merge/push permanece; verificar Git/Actions do SHA efetivo. Não reutilizar resultado remoto da base. Nenhuma migração remota ou envio real.
- Próximo prompt: ler STATUS/fila, assumir TMP-A, ARC-00.A e UI-00.C em worktrees distintas, uma microfatia por executor. Não redistribuir UI-00.A/B, CID-A ou FIN-A como não iniciadas. Integração/API/schema coordenados; D-01..04 continuam pendentes.

### Handoff `#020` — `2026-10-27` — Plano completo e primeira microfatia local

- **Escopo:** specs para finalizar MVP/arquitetura, execução por modelo menor e divisão paralela; retomada pediu resumo de implementação e pendências.
- **Git:** `codex/mvp-specs-20261027` sobre `ee09ad4`, sem commit/push desta nova rodada. Base main publicada tem CI success confirmado; isso não é CI da branch atual.
- **Entregas:** [23 specs e plano](mvp-finalization/README.md), [STATUS por spec](mvp-finalization/STATUS.md), contratos API, rastreabilidade e fila de 61 tarefas/pacotes. Helper UI-00.A implementado por executor menor e corrigido após revisão; 16 testes locais, sem integração nas telas. Nenhuma outra implementação nova de runtime.
- **Gates da retomada:** suíte 391 PASS/0 SKIP com 61 PG (destino E2E55435 identificado), arquitetura17 PASS, TypeScript PASS, plano/links/DAG/lote inicial e diff-check PASS. Não reexecutado E2E completo.
- **Continuidade:** versionar handoff quando aplicável e despachar CID-A/UI-00.B/FIN-A por arquivos separados; não mandar os 61 pacotes a um executor. JSON da fila e DISPATCH fecham ownership; API-I/UI-I/DB-I/QA integram paths globais. Decisões D01..04/ambiente/salão/termos continuam explicitamente pendentes.
- **Limite:** especialistas entregaram specs mas revisão independente final do master foi interrompida por limite de uso. Revisão estrutural/validações foram retomadas pelo coordenador; não afirmar aceite humano, implantação ou receita.

### Handoff `#019` — `2026-10-27` — Correção de lockfile identificada após o push

- **Integração entregue:** implementação `5e281c4`, merge `b924660`, push confirmado em `origin/main`; estrutura revisada e preview `http://127.0.0.1:3101/login` HTTP 200, aberto no navegador.
- **Falha observada:** Actions `40441646925`, etapa npm ci, npm 10.9.9/Node 22: entrada opcional `@swc/helpers@0.5.23` faltante em next-intl. Os testes locais anteriores usaram npm 11, que aceitava o lockfile.
- **Correção:** branch `codex/ci-lockfile-20261027`; acrescentada somente a entrada ausente, sem atualizar versões já travadas nem alterar código. Dry-run npm 10.9.9 em diretório isolado passou. Gates locais reexecutados: arquitetura 17 PASS, suíte 375 PASS/0 SKIP (61 PostgreSQL) e TypeScript PASS. Verificar o novo SHA no Actions após merge/push; o resultado remoto não deve ser inferido do dry-run local.
- **Autoridade:** mesmo pedido explícito de fazer tudo, integrar e dar push; sem nova autorização necessária para corrigir a instalação da própria entrega. Preview e serviços externos preservados.

### Handoff `#018` — `2026-10-26` — Integração/push autorizados e estrutura revisada

- **Pedido:** fazer merge na main, push e conferir organização de pastas, com visualização da versão atual. Autorização explícita substitui o limite anterior de não-commit/merge/push.
- **Git:** commit da implementação e revisão primeiro em `codex/architecture-completion-20261026`, integração na `main` e publicação em `origin/main`; conferir SHAs no Git. Remoto estava 18 commits atrás da main consolidada, sem divergência após fetch.
- **Pastas:** seis módulos com domain/application/infrastructure/fachada; queries de agenda na aplicação; aliases legados e worktrees preservados. [Revisão](STRUCTURE-REVIEW-2026-10-26.md) e README contêm o mapa atual.
- **Verificação atual:** arquitetura 17 PASS; suíte completa 375 PASS/0 SKIP (61 PostgreSQL) e TypeScript PASS. Implementação já passou build/lint/worker-check e quatro E2E na etapa anterior.
- **Visualização:** servidor standalone local `http://127.0.0.1:3101/login`, usando banco E2E 55435 conferido e entrega externa desligada. Sem homepage/deploy registrado no GitHub consultado; não afirmar publicação web automática pelo push.
- **Limites:** controles transacionais e apresentação ainda têm refinamentos documentados; decisões e aceites pendentes do produto não foram resolvidos pelo merge. Retomar futuras edições em nova branch, sem editar diretamente na main.

### Handoff `#017` — `2026-10-26` — Contratos e fronteiras arquiteturais

- **Pedido:** retomar e executar o acabamento da arquitetura com rapidez; interpretar a autorização atual para estrutura, preservando decisões de produto abertas.
- **Base/branch:** `app`, base limpa `c7b510c`; `codex/architecture-completion-20261026`. Trabalho local ainda sem commit/merge/push/deploy.
- **Entregue:** ports tipados nos seis módulos; 20 operações explícitas de catálogo; regras puras centralizadas; oito consultas de agenda na aplicação com read port; retenção classificada/ordenada pela aplicação; recibos decodificados na saída do adaptador. Quatro sentinelas/negativos e nove testes de aplicação adicionados. [Plano/relatório](ARCHITECTURE-COMPLETION-2026-10-26.md).
- **Ambiente:** dependências do lockfile reinstaladas, Prisma Client regenerado. Docker retomado; destino descartável E2E 55435 conferido, configuração gerada reaproveitada em arquivo ignorado. Sem banco remoto/envio real; não usar a configuração antiga de integração deste checkout como se fosse o destino verificado.
- **Gates:** arquitetura 17 PASS; suíte completa 375 PASS/0 SKIP (61 PostgreSQL), TypeScript PASS. Lint/build/worker-check PASS e quatro E2E Playwright PASS; diff-check PASS.
- **Limite:** não afirmar Clean Architecture integral: orquestração de comandos continua nos repositórios transacionais e apresentação não foi decomposta. Não marcar IMP-01..12 ou D-01..D-04 concluídos.
- **Retomada:** confira Git e o relatório atual; não repetir as waves nem reintroduzir despachante genérico/`any` nos ports. Uma extração transacional adicional precisa de ports específicos e mesma prova de atomicidade/replay; separação de UI deve seguir os aceites da jornada afetada.

### Handoff `#016` — Consolidação autorizada da versão de trabalho

- **Pedido atual:** commitar todo trabalho versionável, integrar na `main` e só então perguntar qual resultado esperado deve orientar os quatro passos até finalizar. Autorizações históricas de não-merge são substituídas para esta consolidação local; push/deploy/remoto/envio real não foram autorizados.
- **Preservação:** 17 arquivos originais foram conferidos contra SNAPSHOT e commitados em `4c73c3f` na branch `codex/rem-001e-contract`. O commit `e310faf` já havia capturado esse trabalho antes das waves; manter sua evolução na consolidação. Original recuperável pelo commit, sem copiar segredos. Branch/worktree de análise e waves preservadas.
- **Última implementação:** `0d2d214`, harness E2E + acessibilidade da autenticação. As specs/relatórios e esta reconciliação documental são commitados separadamente antes da integração. O checkout principal `Fechou/app` passa a usar `main` após merge; confirmar SHA no Git.
- **Gates reexecutados:** 362 testes PASS, sem SKIP (incluindo os 61 PostgreSQL), quatro Playwright PASS; arquitetura 13 PASS; TypeScript/lint/build/worker-check PASS. Testes na worktree recente com PostgreSQL E2E 55435 verificado e gateway desligado; nenhum teste no Supabase. Logs locais em `/tmp/fechou-consolidation-*.log`, sem segredos no Git.
- **Contexto corrigido:** README, banco local, Testing, Current-State, Architecture, INDEX, STATE e plano agora distinguem módulos existentes, dívida arquitetural, harness parcial e melhorias pendentes. Integração usa 55434, E2E 55435; a configuração privada antiga 55433 não é transportada/adaptada automaticamente pelo merge.
- **Limite:** merge reúne o que existe; não fecha IMP-01..12, não decide D-01..D-04, não corrige alertas de dependência nem transforma quatro E2E em cobertura completa.
- **Continuidade:** perguntar resultado esperado antes da implementação ampla. Organizar acabamento arquitetural e UI dentro dos pacotes/jornadas existentes. Próxima mudança em branch própria, nunca commit direto na main.

### Handoff `#015` — Harness E2E e autenticação acessível iniciados

- **Base e branch:** worktree `Fechou/worktrees/review-time-e2e-20261020`, branch `codex/fechou-time-e2e-spec-20261020`, base `ab3fd169f994e9b8fdcf36e4998b9279dbd7792f`. Alterações documentais preexistentes preservadas; checkout original e worktree das waves não alterados. Sem commit/push/merge/deploy.
- **Autorização:** IMP-10 e componentes essenciais de IMP-11; Playwright Test + Chromium, banco E2E exclusivo, login pela UI, fixtures locais, dois tenants e papéis distintos. D-01..D-04 permanecem abertas. Nenhuma nova autorização de pacote inferida.
- **Ambiente próprio:** projeto Compose `fechou-e2e-20261020`; porta `55435`; database/user `fechou_e2e`; volume `fechou_e2e_20261020_data`; PostgreSQL 16.15; container `82b4c29b7f62`; cluster verificado pela identidade SQL. 11 migrations aplicadas nesse destino. Flowt/55432, Fechou/55433, waves/55434 e preview 3100 preservados. Container E2E fica ativo; servidor de teste 3101 é gerenciado pelo Playwright e encerra ao terminar.
- **Implementado:** `compose.e2e.yaml`, `scripts/e2e-postgres.mjs`, `playwright.config.ts`, `tests/e2e/auth-tenant.spec.ts`, `tests/setup-env.ts`, dependências de desenvolvimento Playwright/Axe, scripts e artefatos ignorados. Login/cadastro recebeu labels associados, tabs com teclado, feedback anunciado e correção pontual de contraste, sem redesign. Fixtures são únicas por `runId`; remoção apaga somente salões E2E daquele run. Dados de tentativas anteriores permanecem no banco exclusivo; nenhum cleanup global foi executado.
- **Resultado:** `npm run test:e2e` — 4 PASS; suíte Vitest sem DB/JWT externo — 301 PASS, 61 SKIP de integração; arquitetura 13 PASS; TypeScript, lint, build via harness e diff-check PASS. Falhas iniciais de assertions foram corrigidas; axe identificou contrastes insuficientes (inclusive feedback de erro 4.36:1), que foram ajustados e passaram na execução final. Sem falhas E2E pendentes.
- **Dependências abertas:** npm informou 21 vulnerabilidades no conjunto completo; `npm audit --omit=dev` retornou 10 vulnerabilidades de produção, incluindo Next 16.3.0 como crítica (há correção indicada). Não atualizamos runtime fora do escopo. Revisar antes de integrar/publicar. Build também mantém aviso de depreciação `middleware` → `proxy`.
- **Próximo:** IMP-02 / E2E-06 (replay idempotente, B→B/B→C, concorrência e recibos) é independente das decisões D-01..D-04. Não avançar IMP-01 dependente de fuso nem outros pacotes sem observar o plano/autorizações.

Comandos desta entrega, contagens, limitações e proveniência detalhadas em [IMP-10/11 — execução de 2026-10-20](IMP-10-11-EXECUCAO-2026-10-20.md).

### Handoff `#014` — Plano e 12 specs pós-auditoria

- Pedido: definir todas as specs para implementar os ajustes da auditoria geral. Entrega: [plano mestre](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md) e `specs/01..12`, com evidência/risco/alternativas, contratos, dependências, AC, testes, fronteiras e reversão. A spec temporal anterior continua referenciada, sem renumerar T/E2E.
- Base `ab3fd16`; branch documental existente preservada e expandida. Nenhum runtime/migration/serviço externo modificado; sem commit/push/merge/deploy.
- D-01/D-02 foram perguntadas na conversa e seguem pendentes enquanto não houver resposta explícita. BR-FIN-009 já distingue caixa e competência; não reabrir essa regra. Escolha de entrega de recuperação de senha e eventual antecedência pública afetam só partes D-03/D-04.
- Código e contratos do legado monetário mantidos: HTTP atual em reais, JSON durável em centavos, colunas pelo adaptador existente. Conferência expandida precisa desenho aditivo; não reconstruir forma de pagamento/fuso inexistentes por suposição.
- Verificação: arquitetura 13 PASS; Node/jsdom 301 PASS com JWT exclusivo de teste; TypeScript PASS na base executável comum. PostgreSQL/E2E não reexecutados nesta elaboração documental. Checagem de links/IDs/diff concluída; nenhuma spec nova implementada ou aceita.
- Próxima ação: resolver somente decisões necessárias ao pacote escolhido, depois seguir ordem e prompt do plano quando houver autorização de implementação. Preservar arquivos pré-existentes e os 17 arquivos da origem.

### Handoff `#013` — Spec temporal e E2E em revisão

- Base `ab3fd16`, branch documental `codex/fechou-time-e2e-spec-20261020`, worktree `Fechou/worktrees/review-time-e2e-20261020`; origem e branch entregue preservadas.
- Pedido atual: preparar spec, visualizar versão local e esclarecer evidência E2E. Contrato e prompt em [SPEC-CIVIL-TIME-E2E.md](SPEC-CIVIL-TIME-E2E.md). Nenhuma correção de runtime ou migration executada nesta revisão.
- Defeito: agenda armazena componentes civis UTC; comunicação compara com instante real. Reprodução 09:00 São Paulo/12:00Z contra reserva civil 10:00 é bloqueada indevidamente. A spec exige regressões e preserva os instantes técnicos da Outbox.
- E2E da entrega anterior: não foi encontrada suíte de navegador; #012 descreve somente smoke com sessão sintética, sem submissões. A nova matriz E2E-01..12 ainda é trabalho a implementar.
- Validação desta revisão: arquitetura 13 PASS e TypeScript PASS. Suíte inicial 361 PASS/1 timeout de senha; isolado 24 PASS e repetição completa 362 PASS/0 SKIP, sem alterar código/timeouts. Cadastro/login gestor pela UI e persistência SQL confirmados no banco local; demais jornadas E2E pendentes. Detalhes e limites na seção 8 da spec.
- Preview local da base iniciado em `http://127.0.0.1:3100`, banco descartável waves 55434 verificado pelo runner, envio externo desligado e worker recorrente não iniciado. Porta e processo precisam ser rechecados ao retomar.
- Próximo agente: seguir o prompt da spec, resolver a proposta de fuso/default antes da mudança de schema, implementar regressões/correção e depois harness E2E com banco exclusivo. Não fazer merge/push/deploy ou tocar remoto.

### Handoff `#012` — Waves REM-001E e WP-002..WP-006 aceitas na branch isolada

- **Branch/worktree:** `codex/fechou-waves-20261019`, `Fechou/worktrees/waves-20261019`; checkout de origem preservado. Commits pequenos de código, UI e documentação ficam no histórico local desta branch. Sem merge/push.
- **Critérios:** REM-001E (incluindo E-13/E-14), WP-002 financeiro, WP-003 agenda/ator público, WP-004 identidade/catálogo, WP-005 retenção/cliente e WP-006 comunicação/UI estão marcados com evidência em `WORK-PACKAGES.md` e `STATE.md`.
- **Gates:** `npm run test:arch` 13 PASS; `node scripts/local-postgres.mjs suite` 362 PASS / 0 SKIP; `npm run test:integration` 61 PASS; TypeScript, lint, `node scripts/local-postgres.mjs build` (executa `npm run build`), `worker-check` e `git diff --check` PASS. Banco PostgreSQL 16.15 verificado em 127.0.0.1:55434, projeto/container próprio.
- **Validação visual:** smoke com `agent-browser` na aplicação standalone local, com sessão JWT de IDs sintéticos: tabs de `/clientes`, formulários de CRM e resumo de `/financeiro` renderizaram; nenhum formulário submetido/link externo acionado. O endpoint CRM mostrou estados de erro/vazio esperados para o salão sintético.
- **Integrações e limites:** serviço HTTP usado nos testes é somente servidor local controlado. Entrega real permanece desligada por padrão e não foi habilitada. Worker recorrente existe (`npm run worker:communication`), além do endpoint manual de gestor; nenhum daemon/cron ou deploy foi iniciado/configurado.
- **Banco e checkout de origem:** migrations somente na instância descartável própria; sem Supabase remoto ou dados locais. Servidor standalone de smoke parado; PostgreSQL próprio permanece disponível em 55434; containers 55432 e 55433 não foram tocados. Snapshot conferido: 17 arquivos e zero hash diferente no checkout de origem.
- **Próximo passo:** revisar o status e os hashes locais antes de qualquer integração futura. Nenhuma integração, push, deploy, cron ou envio real foi autorizado neste pedido.

### Handoff `#011` — WP-005 aceita; próximo comunicação/UI

- Motor de retenção e CRM 360 implementados; escopo de cliente/opt-out protegido. Histórico promocional real consultado pela fila, schema de mensagens antecipado como dependência de leitura, sem worker/envio ainda.
- EC-WP5-01..05 e isolamento comprovados; suíte 345 PASS sem SKIP, TypeScript/lint/arquitetura PASS. Nenhuma rota de negócio importa db diretamente; health é exceção legítima.
- Próximo WP-006: consumidor durável/claims, recuperação, elegibilidade/validade, gateway com entrega desabilitada por padrão, quatro hooks incluindo lembretes, campanhas e UI. Tests somente contra provedor simulado/local; mensagens reais proibidas.

### Handoff `#010` — WP-004 aceita; próximo clientes

- Identidade e catálogo concluídos contra critérios AC/EC: hash/sessão próprios, convite isolado, login inativa bloqueado, ownership de upsell, réguas decimais e soft-delete.
- Testes PostgreSQL de identidade/catálogo (8), suíte total 335 PASS sem SKIP; TypeScript/lint/arquitetura PASS. Restam só duas rotas de clientes na allowlist; exceções Serializable zeradas.
- Próximo WP-005: parâmetros de retenção/opt-out, domínio RetentionPolicy e fila escopada; depois WP-006 para consumidor da Outbox e UI. Sem integrações reais ou alterações externas.

### Handoff `#009` — WP-003 aceita; próximo WP-004

- Agenda implementada com ports/use cases/domínio e adaptadores de consulta, transações atômicas e Outbox. Fluxos públicos identificam ator com cookie assinado e autorizam gestão com token próprio, sem sessão inventada; actorId persistido é revalidado no replay e permite revogação.
- Provas em tests/integration/agenda.test.ts: concorrência, rollback, próprios horários, bloqueios, ownership, fechamento imutável, adicional com extensão de duração, recibo sem alteração, expiração/revogação e replays públicos.
- Integração total 39 PASS, nenhum SKIP; TypeScript/arquitetura PASS. Next: identidade/catálogo, mantendo bcrypt/JWT/cookie próprios e sem mexer em Supabase.
- Contadores: 17 imports legados; uma exceção de registro. Documentos históricos de suspensão não prevalecem sobre autorização posterior.

### Handoff `#008` — WP-002 aceita; iniciar agenda

- Financeiro migrado para façade/ports/use-cases/repositório e domínio canônico. Replays e snapshots monetários explícitos em centavos; HTTP continua em reais.
- EC-WP2-01..07 comprovados em PostgreSQL (8 testes); suíte completa 332 PASS sem SKIP, TypeScript/lint PASS. Contadores reais: 30 imports legados, auth/register como única exceção Serializable.
- Três endpoints planejados criados com RBAC gestor. Receita, comissões, gorjeta e estorno usam operação transacional durável. Não houve envio externo ou remoto.
- Próximo: WP-003. Definir ator público técnico e autorização de replay antes de conectar os produtores públicos; testar perda de autorização, tenant e concorrência reais. Preservar isolamento 55434 e origem.

### Handoff `#007` — REM-001E aceita em PostgreSQL; iniciar WP-002

- Autorização posterior do Thyago substitui as suspensões REM-001E/WP-002..006. REM-001D não definido; sem remoto/deploy/mensagens reais/merge/push.
- Worktree exclusiva `Fechou/worktrees/waves-20261019`, branch `codex/fechou-waves-20261019`, snapshot em `SNAPSHOT-2026-10-19.json`.
- Banco exclusivo 55434 / projeto `fechou-waves-20261019`, configuração e system_identifier conferidos. Instâncias 55432/55433 preservadas.
- Fundação: recibo obrigatório, replay com autorização renovada, chave estável, JSON opaco ao adaptador, eventos duráveis. E-01..07, E-08F, E-10/E-11/E-13/E-14 testados; 16 testes PostgreSQL PASS sem SKIP. Cenários reais de produtores permanecem abertos.
- Preflight: AST para imports e isolamento por chamada, data inválida pública → 400 com teste, inventário real em ROUTE-INVENTORY.md. Tenant estático não substitui provas comportamentais.
- Próximo: WP-002, mantendo auth/register como exceção até WP-004. Não adaptar mocks para esconder ausência de testes reais.

### Handoff `#006` — `2026-10-19` (Ambiente local Fechou preparado; Supabase verificado via MCP)

- **Escopo autorizado:** container PostgreSQL exclusivo e consulta de disponibilidade remota. A revisão do contrato continua preservada; não implementar a REM-001E com base neste preparo.
- **Entrega:** `compose.yaml`, runner `scripts/local-postgres.mjs`, segredos locais ignorados, comandos npm protegidos e `docs/Local-Database.md`. Instância em `127.0.0.1:55433/fechou_test`, major 16 conforme CI; Flowt em 55432 intacto.
- **Evidência:** identidade do cluster na conexão TCP coincide com a do container. Cinco migrations existentes aplicadas; schema atualizado; três testes de persistência PASS, sem SKIP. Testes negativos do runner impedem uso da configuração remota herdada e execução indevida do modo CI.
- **Supabase via MCP:** projeto Fechou `INACTIVE`; SQL de leitura deu timeout. Não foi reativado/modificado. Remoto informa major 17; não confundir integração local major 16 com validação do remoto.
- **Retomada:** `npm run db:integration:verify` e `npm run test:integration`. Usar somente esse destino descartável para os futuros testes E-03..E-14. Autorizações de implementação dos pacotes permanecem separadas. Alterações estão locais, sem commit/push.


### Handoff `#005` — `2026-10-19` (Revisão documental de JSON, recibos e aceite)

- **Limite autorizado:** somente REM-001E.md e referências em STATE/HANDOFF/WORK-PACKAGES; sem runtime/schema/migration/produtores/worker, REM-001D/WP-002, commit/merge/push. DA-01.A preservada.
- **Antes da edição:** branch `codex/rem-001e-contract`, HEAD `47c13ad1e33e126100787e57a51367fe24beee2e`; seis docs modificados e REM-001E.md não rastreado. Preservadas as alterações existentes, inclusive nos três documentos fora do escopo desta revisão.
- **Contrato ajustado:** centavos BRL explícitos; JSON de payload/resultado opaco à conversão por nome; E-13 exige leitura direta no PostgreSQL e regressão das colunas existentes. E-14 exige recibo para sucesso sem alteração e replay B→B após B→C mantendo C.
- **Aceite:** E-08F é integralmente fundação; E-08P/E-09 e testes das rotas reais ficam WP-002/WP-003. Identidade do ator e autorização de replay público permanecem pendências explícitas dos produtores. Worker E-12 continua WP-006.
- **Ambiente:** PostgreSQL descartável sendo preparado em outra conversa, sem disponibilidade confirmada. Validar destino resolvido e identidade da conexão antes de escrever; mocks/SKIP não provam atomicidade, concorrência ou constraints.
- **Validação desta revisão:** arquitetura 12 PASS, Vitest 355 PASS / 3 SKIP PostgreSQL, TypeScript PASS; diff incremental, links locais e whitespace conferidos. Esses gates não substituem os testes futuros E-13/E-14 nem integração PostgreSQL. Não houve conexão/validação do ambiente; resultados de #004 permanecem históricos.
- **Próxima ação:** apresentar diff e critérios ao Thyago. Nenhuma autorização de implementação foi concedida por esta revisão.

### Handoff `#004` — `2026-10-19` (Contrato REM-001E preparado para revisão)

- **Pedido:** formalizar a proposta revisada e voltar ao Thyago antes de avançar na implementação.
- **Branch/base:** `codex/rem-001e-contract`, a partir de `47c13ad`.
- **Entrega:** [REM-001E.md](../../specs/transactions/REM-001E.md), com prompt literal, alternativas, recibo de operação/idempotência, retenção durável, Outbox genérica, vínculo entre contexto e entidade, matriz de testes e divisão entre fundação/produtores/worker.
- **Autoridade:** DA-01.A confirmada pelo Thyago. O contrato revisado continua proposto; REM-001E, REM-001D e WP-002 sem autorização de implementação.
- **Git:** os 28 arquivos de `a18b0c4` já foram integrados à main. Ambos os worktrees estavam limpos; checks de whitespace do índice e worktree passaram. Edições desta etapa somente em documentação.
- **Gates reexecutados:** arquitetura 12 PASS; Vitest 355 PASS / 3 SKIP; TypeScript PASS. Sem PostgreSQL real, migration ou deploy. Não confundir esses gates com prova dos testes futuros do contrato.
- **Pendências:** contratos anteriores completos/relatório não recuperados; contadores e limitações da auditoria preservados. Versão de entidade é alternativa adicional, não requisito obrigatório da proposta revisada.
- **Prompt de retomada:**
  > Leia AGENTS.md, STATE.md, este handoff e REM-001E.md. Apresente o contrato para revisão do Thyago. Só implemente REM-001E após autorização explícita; não estenda a autorização a REM-001D ou WP-002. Preserve a separação entre testes da fundação e integração dos produtores reais; exija PostgreSQL descartável para comprovar atomicidade e concorrência.

### Handoff `#003` — `2026-10-19` (Consolidação Git e continuidade pelo Codex)

- **Pedido do Thyago:** versionar toda a documentação de projeto, preservar o privado, commitar as mudanças, integrar na main e permitir retomada em outro canal.
- **Código recuperado:** fundação `5e8ef2f` e remediação antes sem commit `a18b0c4`. A integração em `68ff572` preserva também a limpeza local e as instruções de Brain atualizadas.
- **Docs:** `docs/` agora está dentro do repositório; links operacionais relativos. Incluídas regras e referências de produto com proveniência, auditoria, README e política de privacidade. Symlinks locais mantêm `Fechou/docs` e `Fechou/scripts` compatíveis sem criar uma segunda fonte editável.
- **Verificação local:** arquitetura 12 PASS; Vitest 355 PASS/3 SKIP; TypeScript, lint e build PASS. Integração PostgreSQL não executada. Ver limites em STATE.md.
- **Estado real:** shared implementado; nenhum módulo em `src/modules/`. Há 36 rotas legadas e três exceções transacionais. Não declarar Wave 1 aceita contra os contadores originais sem reconciliá-los.
- **Próximo passo prioritário:** o Thyago tem um prompt de ajustes anterior à implementação das próximas waves. O texto ainda não está disponível nesta sessão/repositório. Aplicá-lo primeiro; preservar as pendências da auditoria e não iniciar automaticamente Wave 2.
- **Limites:** REM-001A/B aparece nos testes; textos formais REM-000/REM-001 e DA-01 não foram localizados. Outbox transacional segue recomendação, não nova decisão aprovada. Não houve migration ou deploy.
- **Prompt mínimo de retomada:**
  > Leia AGENTS.md, docs/execution/STATE.md, HANDOFF.md e AUDIT-2026-10-19.md no checkout atual; confira branch/HEAD/status. Use o prompt de ajustes fornecido pelo Thyago antes de continuar as waves. Não trate o handoff #002 como autorização para executar WP-002..006 agora. Preserve os gates de PostgreSQL/staging e não converta recomendações de auditoria em decisões aprovadas.



### Handoff `#002` — `2026-10-19` (Wave 1 `WP-001` Concluída)
- **Agente / Papel:** Software Architect & Implementation Agent (Antigravity)
- **Branch / Worktree:** `florianothyago/analise-arquitetura-repositorio-fechou` (`.`)
- **Pacotes Concluídos nesta Sessão:**
  - Formalização do **Contrato de Loop Autônomo**, **Critérios de Aceite (`AC-WP1..6`)** e **Casos de Borda Obrigatórios (`EC-WP1..6`)** em [`docs/archive/execution-2026-11-05/WORK-PACKAGES.md`](WORK-PACKAGES.md).
  - **Execução completa da Wave 1 (`WP-001` — Fundação `src/shared/`):**
    - Criados [`src/shared/db/client.ts`](../../../src/shared/db/client.ts), [`src/shared/serializable-retry/with-serializable-tx.ts`](../../../src/shared/serializable-retry/with-serializable-tx.ts), [`src/shared/civil-time/agenda-time.ts`](../../../src/shared/civil-time/agenda-time.ts), [`src/shared/errors/domain-errors.ts`](../../../src/shared/errors/domain-errors.ts), [`src/shared/http/error-mapper.ts`](../../../src/shared/http/error-mapper.ts), [`src/shared/http/tenant-context.ts`](../../../src/shared/http/tenant-context.ts), [`src/shared/events/domain-events.ts`](../../../src/shared/events/domain-events.ts) e [`src/shared/index.ts`](../../../src/shared/index.ts).
    - Mantidos re-exports compatíveis em `src/lib/{db,prisma-retry,agenda-time}.ts`.
    - Removidas as 2 rotas órfãs (`src/app/api/debug/route.ts` e `src/app/api/route.ts`).
    - Criada a suíte [`src/shared/__tests__/shared-foundation.test.ts`](../../../src/shared/__tests__/shared-foundation.test.ts) validando 100% dos critérios `AC-WP1-01..05` e casos de borda `EC-WP1-01..06` (12 testes PASS).
- **Estado dos Testes na Saída:**
  - `npm run test:arch`: **6/6 PASS**.
  - `npx vitest run`: **37 suítes / 346 testes PASS**.
  - `npx tsc --noEmit`: **0 erros**.
- **Prompt Pronto para o Próximo Passo do Loop Autônomo (`Next Action Prompt`):**
  > "Execute o loop autônomo a partir da **Wave 2 (`WP-002` — Subdomínio `src/modules/financeiro/`)** seguindo estritamente `docs/archive/execution-2026-11-05/WORK-PACKAGES.md` até concluir a **Wave 6 (`WP-006`)**, validando todos os Critérios de Aceite (`AC-WP2..6`), Casos de Borda (`EC-WP2..6`) e zerando as catracas `ARCH-004` e `ARCH-005` em `src/__tests__/architecture/dec-024-architecture.test.ts`."
