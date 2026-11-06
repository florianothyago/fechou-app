---
title: ARC-05 - Integração arquitetural e prevenção de regressão
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-05 — Fechar a extração com prova e retirada segura do legado

## Objetivo e prioridade

Integrar as fatias ARC-00..04, provar que orquestração de comando e políticas saíram dos adaptadores e impedir regressão. Esta spec não declara o MVP pronto por contar arquivos ou passar teste estático. O gate comercial/piloto também exige as jornadas, decisões de produto, segurança e restauração definidos no plano mestre.

Pode-se integrar um módulo por vez e liberar sua jornada depois dos seus gates; não há dependência universal de terminar seis módulos antes de testar o salão. A conclusão **arquitetural integral desta rodada** exige a matriz dos seis módulos abaixo. Não deixar o terceiro pilar (CRM/hooks) implicitamente fora do aceite final DEC-025.

## Dependências, leitura e ownership

- Ler ARC-00..04, `docs/Architecture.md`, `docs/Technical-Guidelines.md`, `docs/Testing.md`, `src/__tests__/architecture/dec-024-architecture.test.ts`, `tests/integration/*`, `.github/workflows/ci.yml` e fachadas dos seis módulos.
- Owner único de `src/__tests__/architecture/**`, novos testes contratuais compartilhados e alterações finais de documentação/índice/estado. O coordenador continua dono de STATE/HANDOFF/master e decide quando aplicar a minuta desta tarefa. Não sobrescrever essas notas por iniciativa de outro executor.
- Owners de módulos removem seu próprio código morto. Este integrador não edita simultaneamente módulos ainda ativos; abre lista concreta de alterações e recebe handoff do owner antes de editar.
- CI/runner/lockfile têm owner de operação. Mudança de sentinela pode preparar patch de workflow, mas não gravá-lo em paralelo ao owner de operação.

## Matriz de conclusão por módulo

| Módulo | Política/orquestração esperada na aplicação | Persistência técnica que permanece na infra | Dependência |
| --- | --- | --- | --- |
| financeiro | montar comanda/régua, calcular distribuição/gorjeta/assistente, decidir saldo/estorno/corte e montar evento | queries, writes condicionais, codec, transação/receipt/outbox | ARC-01.B..D |
| agenda | ownership, política de slot/estado, seleção de extras/cliente, montar resultado/evento | consultas escopadas, writes, codec e vínculo restrito de replay | ARC-02.B..D |
| identidade | normalizar configuração e sequenciar cadastro/aceite | uniqueness/query, inserts/updates e crypto adapter | ARC-03.I |
| catálogo | decidir vínculo/inativação/normalização e montagem de resposta | CRUD tipado, contagem/ownership no snapshot, constraints | ARC-03.C |
| clientes | normalização/save, retenção, estatísticas/projeção do histórico | carga de candidatos/visitas e writes tipados | ARC-03.L |
| comunicação | planejar hooks/campanhas/lembretes e decidir elegibilidade/fallback/status/retry | SQL/locks, lease/CAS/fencing, queries/writes e gateway | ARC-04.A..D |

Port que aceita `execute(resource,method,...)`, objeto `where/include/select`, delegates por modelo ou `Prisma.TransactionClient` na aplicação **não** satisfaz a matriz. Mover arquivo de pasta sem mudar responsabilidades tampouco satisfaz.

## Fatias de implementação

### ARC-05.A — Sentinelas aditivas cedo

Pode começar junto a ARC-00, mas os novos checks específicos de módulo só tornam-se exigidos quando aquele módulo migra. Não quebrar o branch principal por exigir conclusão de trabalhos ainda em andamento. Usar lista explícita de módulos/fatias concluídos temporariamente, com motivo/data e retirada obrigatória no final; não aumentar allowlists existentes ARCH-004/005, que permanecem vazias.

Estender o parser AST existente, sem regex que confunda comentário/string com código:

1. Scan de `src/shared/application/ports/**` e `src/modules/*/application/ports/**`: zero AnyKeyword, import de Prisma/Next/React, `Prisma.*` em tipos e tipos HTTP de request/response/query. Permitir JsonValue/codec e tipos próprios.
2. Scan de aplicação por import/require/dynamic import/export para `@prisma/client`, db e infraestrutura, incluindo import type e caminhos relativos resolvidos. Nenhum type import de `Prisma.GetPayload` como atalho de DTO.
3. Scan de fachadas: não reexportar símbolos de infraestrutura. Instanciar adapter na composition root permanece permitido; funções exportadas delegam à aplicação.
4. Testes de responsabilidade por módulo migrado: adapters não importam/chamam motores/políticas de cálculo, elegibilidade e estado para decidir o comando. Codec explícito de conversão monetary/JSON e mapeamento técnico são exceções nomeadas por arquivo, não uma autorização ampla a todo infrastructure.
5. Testes negativos por regra, com fixtures inline contendo violações reais. Manter controles de transação/tenant/privado e os casos negativos existentes.

O item 4 combina inspeção AST de imports proibidos concretos por módulo com revisão do diff/AC de aplicação. Não alegar detecção semântica universal: um cálculo inline pode burlar nome/import. O relatório identifica esse limite e mostra testes de aplicação cobrindo decisão/sequência.

### ARC-05.B — Integração por módulo, contratos e compatibilidade

Para cada handoff, comparar base e versão nova nas mesmas fixtures; verificar código de erro, resultado HTTP, ordenação, unidades, scopes/fingerprint e envelopes de eventos/recibos. Não regravar snapshots automaticamente. Adicionar ao relatório `módulo/fatia → arquivo → AC → teste → comando → SHA → resultado → limite`.

Inventariar imports via `rg` e parser antes de retirar wrappers antigos. Preservar `src/lib/{db,agenda-time,prisma-retry,calcDisponibilidade,agendamento-status}.ts` e `src/domain/comissao` enquanto houver consumidor. Remover somente implementação duplicada/caminho morto após migração, sem apagar utilitário ainda canônico. Testes que importam compatibilidade também contam como consumidores; migrá-los intencionalmente e não para ocultar uma quebra.

O adaptador `executeOperation` antigo pode permanecer como export compatível delegando ao runner novo. No encerramento, não pode manter algoritmo concorrente de fingerprint/receipt/outbox nem duas implementações de regra para o mesmo comando.

### ARC-05.C — Gate final da rodada

Executar os gates no mesmo SHA de integração e com DB validado. Não rodar suíte PG e navegador sobre a mesma instância simultaneamente. Verificar primeiro runner/tenant/cluster e só depois fixtures. Artefatos de browser, logs e configs locais não entram no Git.

- `npm run test:arch`, suíte completa, `npx tsc --noEmit`, lint e build.
- Suítes reais de outbox/financeiro/agenda/identidade/catálogo/clientes/comunicação sem SKIP nos casos exigidos, com provas de SQL/rollback/concorrência/fencing.
- E2E aplicáveis das jornadas implementadas no plano mestre, com backend e PostgreSQL reais. Os quatro E2E históricos de auth não substituem as jornadas financeiras/públicas/CRM.
- Worker-check e teste local de recuperação de lease/backlog, sem envio externo real.
- Instalação de checkout limpo com a versão de npm/Node do CI (o problema de npm10/11 de ee09ad4 não deve reaparecer). Não regenerar lockfile por outro gerenciador como efeito colateral.

## Aceite

- **AC-05.1:** os novos sentinelas têm casos positivos e negativos; uma violação intencional de cada regra falha pelo motivo correto. Nenhum teste existente é enfraquecido/skipado.
- **AC-05.2:** ports e aplicação do shared e dos seis módulos não expõem Prisma/HTTP/any, e fachadas não pulam a aplicação para exportar infraestrutura.
- **AC-05.3:** a matriz de responsabilidade está completa para os seis módulos, com ACs das specs responsáveis e teste de aplicação + revisão do adapter. Nenhum módulo é marcado DONE por mero movimento de arquivo.
- **AC-05.4:** DA-01.A/E-13/E-14, reautorização de replay, constraints/Serializable e fencing mantêm provas PG; recibos antigos continuam legíveis.
- **AC-05.5:** não sobra implementação de regra duplicada após retirada dos caminhos migrados; wrappers restantes têm consumidores e função de compatibilidade documentados.
- **AC-05.6:** gates finais vinculados ao SHA e ambiente, sem contagem histórica apresentada como resultado atual. Falha inicial/retry/skip e cobertura de device/provider permanecem explícitos.
- **AC-05.7:** documentação/README/STATE/HANDOFF apontam para a composição real e distinguem arquitetura entregue, correções IMP, decisão aberta e gate do piloto/comercial. Atualização de STATE/HANDOFF é integrada pelo coordenador.

## Rollback e limites

Integração pode voltar ao SHA compatível anterior sem desfazer migrations/dados; esta rodada arquitetural não prevê migration. Pausar worker apenas no ambiente de teste controlado se necessário; restaurar composição e retomar os mesmos recibos/eventos. Não usar reset/prune/limpeza de ledger para obter verde.

Se a integração revelar contrato quebrado, não adicionar exceção ampla a guardrail. Isolar módulo/fatia, reproduzir e devolver ao owner. Se a mudança exigir escolha comercial/fuso/caixa/consentimento, registrar ID de decisão e continuar apenas os casos independentes. Segurança, backup e jornadas continuam gates do piloto, independentemente do número de testes arquiteturais.

## Prompt do executor

> Execute a fatia ARC-05 indicada após receber os handoffs/SHAs dos módulos. Você é dono dos testes de arquitetura e da matriz de integração, não das edições concorrentes nos módulos ou CI. Não reverta trabalho alheio. Adicione sentinelas AST com negativos sem quebrar a base por requisitos ainda não integrados; mantenha allowlists ARCH-004/005 vazias. Revise ports/compatibilidade/resultados por módulo e rode os gates no destino reservado. Entregue matriz verificável, patch documental para o coordenador e riscos reais; não marque piloto/produção pronto por PASS estático.
