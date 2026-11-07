---
title: Lotes de execução do pacote COR
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# Lotes de execução do pacote COR

> **Objetivo deste documento:** orientar a execução das correções em quatro lotes com frentes paralelas, responsáveis e pontos de integração, preservando os critérios das specs e as decisões ainda abertas.

Este documento organiza o despacho aprovado em conversa, sem criar uma nova fila.
[WORK-QUEUE](../../../execution/WORK-QUEUE.json) continua sendo a fonte de estados e `dependsOn`;
[STATE](../../../execution/STATE.md), [HANDOFF](../../../execution/HANDOFF.md) e as specs registram o contexto e os critérios vigentes.
A regra mais recente, aprovada em2026-11-07, limita a execução a um implementador por vez e revisão separada.
Organizar lotes não implementa correções, não encerra achados e não aprova regras abertas.

## Protocolo de despacho

- Limite vigente aprovado em 2026-11-07: um implementador por vez, com revisão separada e escopo curto, usando `gpt-6.1-terra` com `reasoning: high`. Substitui o limite anterior de três para conter contexto e rodadas. Os lotes abaixo representam dependências e divisão lógica; não autorizam três despachos simultâneos.
- QA e revisão independentes entram quando houver vaga, com escopo e versão identificados; não contar revisão como implementação ou aceite automático.
- Antes de cada despacho, o coordenador confere fila e bloqueios, checkout, branch, estado Git, referência e SHA efetivos, baseline e alterações existentes.
- Registrar no despacho a lista exata de arquivos permitidos, testes próprios, limites, dependências, critérios da spec e evidência esperada; caminhos abaixo são áreas iniciais, não listas fechadas.
- Nenhum arquivo pode ter dois autores simultâneos. Se surgir interseção, parar a escrita, devolver ao coordenador e transferir propriedade explicitamente após integração e revisão.
- O coordenador é o único autor de `docs/execution/`, fila, contratos compartilhados, fixtures compartilhadas e auditoria E2E compartilhada; donos editam testes próprios dentro da lista acordada.
- Alteração de contrato ou fixture compartilhada é proposta ao coordenador com impacto e consumidores; não alterar por conta própria nem contornar dependência com dados fictícios.
- O coordenador integra e revisa cada entrega, atualiza documentos e fila conforme evidência e resolve conflitos sem sobrescrever trabalho existente.
- Um achado ou caso passa apenas com evidência pertinente; resultado parcial ou bloqueado permanece identificado como tal.

### Evidência e ambiente

- Para cada caso, registrar ID, regra, entrada, papel e salão, resultado HTTP esperado e observado, efeito no banco, teste, comando e resultado.
- Registrar referência/SHA, estado dirty, ambiente e limites; quando aplicável, entradas e valores esperados/observados em centavos e consulta SQL independente.
- Mocks não comprovam persistência, concorrência ou jornada real; usar PostgreSQL real e Playwright quando exigidos pela spec.
- O coordenador serializa os runners e o acesso ao PostgreSQL local de testes `55435` e à aplicação de testes `3101` entre frentes e gates.
- Antes de usá-los, validar destino e isolamento; dados sintéticos por execução e limpeza restrita a IDs exatos.
- Não usar demo `55434`, seed global, banco remoto ou mensagens reais. Não executar serviços externos como prova implícita.
- Schema ou migration dependem de definição prévia justificada e autorização aplicável; não presumir necessidade nem política.
- Rodar testes focais e gates do `app/AGENTS.md` na entrega pertinente, além de `check:plan` e `git diff --check`; registrar falhas e limites sem alterar detectores para obter verde.

## Lote 1 — contratos e backend independentes

**Entrada:** COR-02, COR-03 e COR-05 elegíveis na fila, escopos autorizados e arquivos exclusivos atribuídos.
Executar as três frentes uma por vez; caracterização e preparação das definições de COR-01/04 podem avançar durante o lote sem ultrapassar o limite de agentes.

| Frente | Dono e limites | Prioridade e saída parcial |
| --- | --- | --- |
| COR-02 financeiro | `src/modules/financeiro/` e produtores financeiros; testes financeiros próprios | FIN-08 com TMP-07 em conjunto: financeiro implementa o corte e reconcilia caixa; demais FIN conforme spec. |
| COR-03 agenda/calendário | `src/shared/civil-time/`, consultas e infraestrutura de agenda, inclusive `PrismaDisponibilidadeV3.ts`; testes próprios | Calendário, disponibilidade e tempo civil; fornecer a COR-02 a semântica civil necessária para TMP-07. |
| COR-05 eventos | `src/shared/events/`, canal e consumidor de eventos; testes próprios | Contrato de outbox compartilhada e reconexão; produtores financeiros continuam com COR-02. |

A coordenação de FIN-08/TMP-07 fixa entradas, corte e resultado esperado antes da prova conjunta;
COR-03 não escreve no corte financeiro e COR-02 não altera `civil-time` simultaneamente.
Mudanças na outbox compartilhada pertencem a COR-05; COR-02 propõe necessidades e mantém seus produtores.
COR-03 possui `PrismaDisponibilidadeV3.ts` durante o lote; sua transferência a COR-01 ocorre depois da integração, sob coordenação.

**Saída:** casos executados e bloqueios por ID documentados, interfaces integradas e revisadas.
COR-05 continua `ready` enquanto houver casos independentes executáveis. Se restar somente a parte de EVT-05
dependente de COR-04, registrar `blocked`, motivo e dependência COR-04 na fila;
não declarar COR-05 integralmente concluída no Lote 1. A fila recebe somente estados sustentados por evidência.

## Lote 2 — prontidão, sessões e integração do backend

**Entrada COR-01:** respostas explícitas sobre onde a gestora seleciona serviços por profissional e sobre o alcance da prontidão global.
Até lá, permitir caracterização e preparação de testes; não vincular toda equipe a todos os serviços nem escolher regra por inferência.
Após as definições, COR-01 assume identidade, catálogo e consumo mínimo de onboarding conforme sua spec;
`PrismaDisponibilidadeV3.ts` passa de COR-03 para COR-01 apenas após transferência coordenada.

**Entrada COR-04:** caracterização da jornada real de troca no mesmo segundo e definição do mecanismo e das políticas de legado, falha de leitura e propagação/cache.
Caracterização e formulação de alternativas podem ocorrer no Lote 1; nenhuma política aberta fica aprovada por este plano.
COR-04 é dona da revogação e dos testes de sessão e isolamento atribuídos no despacho.

Após COR-04, coordenar com COR-05 a integração e prova de EVT-05 no canal real;
a propriedade de cada arquivo compartilhado é atribuída por vez. Não encerrar COR-05 antes dessa prova.
O coordenador resolve interfaces entre COR-01..05 e verifica regressões e evidências transversais.

**Saída:** COR-01..05 concluídas conforme suas specs e estados/dependências efetivos da fila;
revisão e gates de integração do backend concluídos, com bloqueios resolvidos ou mantidos explícitos.
Só então COR-06 pode ser liberada: suas dependências abrangem todas as cinco CORs.

## Lote 3 — integração funcional das telas

**Entrada:** COR-01..05 concluídas, interfaces disponíveis e COR-06 desbloqueada na fila.
Dividir nas três frentes abaixo, executadas uma por vez com arquivos exatos e testes próprios definidos antes do despacho:

| Frente | Escopo inicial |
| --- | --- |
| Detalhe/Início | INT-01..03: detalhe do atendimento e comandos de agenda. |
| Recepção | INT-04: seleção de cliente e dados da agenda. |
| Portal profissional | INT-05..06 juntos: início, ganhos e recuperação de intenção. |

Arquivos de cliente, comando ou fixture comuns têm um dono por vez; coordenação integra as mudanças.
Lacuna de DTO volta ao módulo dono com teste de projeção; não inventar valor ou fonte no cliente.

**Saída:** INT-01..06 e respectivos achados comprovados individualmente, regressões e jornadas pertinentes executadas,
com diferenças entre UI, API e banco investigadas. COR-06 só fecha conforme a fila e sua spec.

## Lote 4 — UI-POLISH e aceite

**Entrada:** COR-06 concluída, `UX-DECISIONS` respondida e telas/estados selecionados;
AUD-08 também exige decisão sobre o cartão da gestora no celular. COR-07 orienta a tarefa `UI-POLISH`, sem criar outra tarefa.
Qualquer retomada de paralelismo exige nova avaliação com Thyago; o limite vigente é um implementador por vez, com escopos e arquivos independentes;
se houver sobreposição, serializar. Não presumir aprovação de desvios, telas ou regras de fluxo.

**Saída:** critérios de `UI-POLISH` e COR-07 demonstrados nas telas selecionadas, com regressões pertinentes e estados não verificados declarados.
`AUD-FOLLOWUP` depende do fechamento das tarefas indicadas na fila e de evidência dos achados;
verificação local não equivale a aceite de usuárias ou prontidão para piloto.

## Roteiro pronto para despachar o Lote 1

1. Conferir `app/AGENTS.md`, fila, estado, handoff, specs COR-02/03/05 e decisões aplicáveis; resolver diferenças antes de iniciar.
2. Capturar branch, SHA, dirty, baseline e testes existentes; definir listas exatas de arquivos e responsáveis sem escrita concorrente.
3. Despachar sequencialmente COR-02, COR-03 e a parte independente de COR-05 com `gpt-6.1-terra`, `reasoning: high`, cada uma com escopo, limites e evidência por caso.
4. Fixar a interface FIN-08/TMP-07, a propriedade de `PrismaDisponibilidadeV3.ts` e a interface outbox/produtores antes de alterações compartilhadas.
5. Controlar a fila de acesso a `55435`/`3101`; reservar vaga para QA/revisão ao terminar uma frente e integrar por ordem coordenada.
6. Registrar resultados, bloqueios e propostas de definição; manter EVT-05 pendente até COR-04 e verificar os gates antes de liberar o lote seguinte.

Riscos centrais: conflito em arquivos e testes compartilhados, provas concorrentes no mesmo ambiente, política de segurança não definida,
reconciliação de corte/fuso e dependência EVT-05. Um bloqueio suspende o caso afetado e é comunicado ao coordenador;
não autoriza alterar regra de negócio, segurança ou retenção por palpite.

## Retomada do lote2 em2026-11-07

Decisões COR01/04 aprovadas no registro DECISIONS. Sequência: (1) habilitações explícitas e prontidão derivada, PR01..06; (2) versão da sessão e falha temporária fechada, AUT01..06, integrando revalidação do canal EVT05; (3) revisão separada dos diffs, bateria comum/PG/tipos/arquitetura e E2E pertinente, atualização da fila conforme evidência. O coordenador mantém documentos/fila e runner PG/E2E exclusivos. Não executar COR06 antes de provar COR01/04/05.
