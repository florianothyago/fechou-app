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
