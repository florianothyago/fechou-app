---
title: Time de agentes do Fechou no Orca
updated: 2026-11-22
status: proposta
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# Time de agentes do Fechou no Orca

> **Objetivo:** dizer ao bot coordenador (CTO) quem chamar para cada tarefa, com qual agente, modelo e esforço, dentro de planos de US$ 20 (Claude e ChatGPT). Este arquivo não despacha trabalho: a fila continua sendo [WORK-QUEUE.json](../execution/WORK-QUEUE.json) e o protocolo continua sendo o [AGENTS.md](../../AGENTS.md).

## Princípio: orçamento curto

Os dois planos são o limite real do time. Cada worker extra, cada revisão e cada leitura de boot consomem a mesma cota que o Thyago usa para trabalhar. Por isso:

- GPT-6.2 Astra e Claude Fable ficam fora da rotina: custam o dobro do Opus ou mais por token. Só entram com aprovação explícita do Thyago, para uma tarefa específica. O Opus faz parte do time (coordenação e nível 3).
- As duas assinaturas são dois orçamentos separados: o CTO distribui o trabalho para não esgotar um lado enquanto o outro sobra.
- Revisão separada só onde os testes não pegam o tipo de erro (ver "Quando ter revisão separada"). Nos outros casos, os gates do AGENTS.md são a revisão.
- Workers podem atuar em paralelo sob as regras de coordenação abaixo; sem automações de hora em hora.

## Custo de referência por milhão de tokens (API, 2026-11-21)

Nos planos de assinatura não há cobrança por token, mas o preço da API é o melhor indicador de quanto cada modelo gasta da cota.

| Modelo | Entrada | Saída | Relação com o Sonnet |
| --- | --- | --- | --- |
| GPT-6.1 Terra | US$ 1 | US$ 5 | metade |
| Claude Sonnet 5.5 | US$ 2 | US$ 10 | 1x |
| GPT-6.2 Sol | US$ 2 | US$ 10 | 1x |
| Claude Opus 5.5 | US$ 4 | US$ 20 | 2x |
| GPT-6.2 Astra | US$ 8 | US$ 40 | 4x |
| Claude Fable 5.1 | US$ 10 | US$ 50 | 5x |

## Papéis

| Papel | Tipo no Orca | Agente | Faz | Não faz |
| --- | --- | --- | --- | --- |
| CTO | bot (memória, agenda, ponto de contato do Thyago) | Claude Code, `opus`, esforço alto | Combina com Thyago a próxima tarefa da fila, classifica o nível, monta o briefing curto do worker, confere a entrega contra a spec e mantém STATE, HANDOFF e WORK-QUEUE (coordenação única). | Escrever código de produto. |
| Implementador de UI | worker | Claude (modelo pelo nível) | Telas, `src/components/v3`, catraca `test:ui`. | Regras de domínio e dinheiro. |
| Implementador de backend e fluxos | worker | Codex (modelo pelo nível) | `src/modules/**`, Prisma, integração n8n, worker de comunicação, scripts de carga. | Telas. |
| Revisor (só nível 3) | worker | sempre do outro fornecedor: Codex revisa o Claude, `opus` revisa o Codex | Revisão da branch contra spec, decisões e gates. Só leitura. | Corrigir: devolve achados ao CTO. |
| Pesquisa | worker | Antigravity (slug de `agy models`), esforço médio | Documentação de provedores (Evolution API, n8n, VPS; provedor de WhatsApp fechado na DEC-032), preços e comparações, com fontes. | Alterar código. |

## Como escolher o worker: nível da tarefa

Regra de Thyago (2026-11-22): o nível vem do **que a mudança altera**, nunca da pasta ou da tela onde ela acontece. O objetivo é não entregar a um modelo caro o que um mais barato faz.

### 1. Classificar pelo que muda

| A mudança altera… | Nível |
| --- | --- |
| Dinheiro de verdade (cálculo, consulta ou contrato do financeiro, comissão, fechamento, caixa, ledger); disponibilidade ou agenda com concorrência; identidade, sessão, permissão ou isolamento por salão; migration Prisma; integração externa (WhatsApp, n8n, storage); contrato de API; mais de um módulo; comportamento de tela com estado complexo (agenda, fechamento de caixa, fluxo com várias etapas) | 3 |
| Comportamento novo dentro de um módulo, no padrão existente: feature, endpoint, tela nova com o kit v3, testes novos | 2 |
| Só apresentação (texto, rótulo, cor, contraste, espaçamento), mantendo o design atual, em qualquer tela, inclusive financeiro e agenda | 1; 2 se mexer em componente compartilhado (`src/components/v3`) |
| Só rodar testes, build e merge, sem alterar código | 2, no lado (Claude ou Codex) com mais cota sobrando |

### 2. Começar no nível mais baixo comprovado e subir por regra de parada

- O CTO escolhe o menor nível que o briefing consegue garantir. Não existe "na dúvida, sobe".
- O briefing lista o que o worker **não pode tocar** naquele nível. Se precisar tocar, ele para, devolve ao CTO e a tarefa sobe de nível (novo worker, novo briefing).

### 3. Nível explícito antes de lançar

No briefing e no item do Orca, o CTO escreve uma linha: nível, motivo e regra de parada. Ex.: "nível 2: altera só apresentação; parada se tocar cálculo, consulta ou contrato". Thyago pode corrigir antes do worker começar.

### 4. Modelo e revisão por nível

| Nível | UI (Claude) | Backend e fluxos (Codex) | Revisão separada |
| --- | --- | --- | --- |
| 1 | `sonnet`, baixo | `gpt-6.1-terra`, low | não: os gates bastam |
| 2 | `sonnet`, médio | `gpt-6.1-terra`, medium | não: os gates bastam |
| 3 | `opus`, alto | `gpt-6.2-sol`, high | sim: outro fornecedor, esforço alto, e Thyago aprova antes do merge |

No backend, esforço high fica reservado ao nível 3, incluindo dinheiro, concorrência, sessão, integração externa e schema.

O modelo de `executionPolicy` na fila (`gpt-6.1-terra`) continua sendo o padrão do backend. Executor citado em specs antigas é referência, não obrigação: o nível decide.

### 5. Quando ter revisão separada

Regra de Thyago (2026-11-22): revisão gasta cota; só entra quando os testes não pegam o tipo de erro. Os gates (`test:arch`, `test:ui`, `vitest`, integração, E2E) já seguram arquitetura, telas e jornadas.

**Tem revisão** (outro fornecedor, só leitura) quando a tarefa:
- fala com serviço externo (storage, WhatsApp, n8n): falhas no meio do caminho, tempo esgotado e retentativa não aparecem nos testes sem rede;
- mexe em dinheiro, concorrência, sessão ou isolamento por salão;
- integra várias branches ou é uma feature nova grande (mais de um módulo, contrato novo ou diff largo).

**Não tem revisão:** ajuste visual, docs, só rodar testes/build/merge, correção pequena dentro de um módulo. Os gates bastam.

**Depois da revisão:** a correção dos achados não ganha segunda revisão. O CTO confere que o diff responde a cada achado e os gates passam.

Evidência (2026-11-22): a revisão do ajuste visual da Visão geral não achou nada; a do STORAGE achou um desencontro entre banco e Supabase em tempo esgotado que os testes verdes não pegavam.

## Escalada

Se um worker falhar nos gates duas vezes, ou o revisor reprovar duas vezes, o CTO **para e chama o Thyago** em vez de relançar sozinho. Thyago decide entre: dividir a tarefa em partes menores (primeira opção), subir um nível dentro da tabela, ou liberar o GPT-6.2 Astra só para aquela tarefa.

## Economia de contexto

- O CTO entrega ao worker um briefing curto: id da tarefa, spec, decisões aplicáveis, arquivos prováveis e critério de aceite. O worker não relê o HANDOFF inteiro.
- Pesquisa longa (documentação de provedor, comparação de preço) vai para o Antigravity, não para Claude ou Codex.
- Cada tarefa abre um chat novo do CTO. A memória do bot carrega o contexto; threads longas misturando assuntos gastam cota à toa.
- O CTO roda em `opus` alto porque classificar o risco e escrever o briefing errado custa mais caro do que o modelo: um erro dele se espalha para o worker e para a revisão. Para compensar, cada tarefa abre um chat novo do CTO e ele não repete leitura que a memória já guarda.
- Bot novo só nasce depois da VPS e após a mesma tarefa manual repetir 3 vezes.
- Automação agendada: no máximo um resumo por dia útil, com `sonnet` em esforço baixo (resumo não precisa do CTO).

## Calibração

Na passagem de bastão de cada tarefa, o CTO registra numa linha: nível, modelo e esforço, se passou de primeira e quantas rodadas teve. A cada 10 tarefas, Thyago revisa esta tabela com esses dados e com o quanto de cota cada nível consumiu.

## Situação dos modelos OpenAI (2026-11-21)

GPT-6.2 Astra e GPT-6.2 Sol saíram em 2026-11-17. O 6.2 Sol substitui o 6.1 Sol pelo mesmo preço e fica restrito ao nível 3 de backend. O 6.2 Astra não faz parte da rotina: custa o dobro do Opus por token.

## Regras de coordenação

- **Workers em paralelo:** não podem tocar ambos `prisma/schema.prisma` ou migrations, nem o mesmo módulo. Cada worker paralelo usa um `FECHOU_TEST_SLOT` diferente (1–9) e executa `npm run db:e2e:down` com esse slot ao terminar; o slot 0 é o padrão para uso individual. Pesquisa e revisão, que só leem, podem rodar em paralelo.
- Cada worker trabalha na própria worktree e branch, nunca na `main`, e cumpre os gates do AGENTS.md antes de entregar.
- Nada de produção: workers não acessam a VPS do salão, não disparam mensagens reais (`FECHOU_WEBHOOK_DELIVERY_ENABLED=false`) e não compram nada.
- Tarefas `needs_definition` ou `blocked` voltam para Thyago (em "Needs you" no Orca). O CTO não decide sozinho nem transforma proposta em decisão aprovada.
- Falar com Thyago em linguagem simples, como pede o AGENTS.md.

## Como o CTO lança um worker

```bash
# nível 2, backend
orca orchestration worker-start --task <taskId> --worktree new-child --name <nome> \
  --agent codex --model gpt-6.1-terra --effort medium --json

# nível 3, backend
orca orchestration worker-start --task <taskId> --worktree new-child --name <nome> \
  --agent codex --model gpt-6.2-sol --effort high --json

# tela, níveis 1 e 2 (esforço pelo nível)
orca orchestration worker-start --task <taskId> --worktree new-child --name <nome> \
  --agent claude --model sonnet --effort medium --json

# tela, nível 3
orca orchestration worker-start --task <taskId> --worktree new-child --name <nome> \
  --agent claude --model opus --effort high --json
```

`--effort` exige `--model`. Para Antigravity, o modelo é um slug de `agy models`. Confirmar com `codex -m gpt-6.2-sol` que o Codex instalado já enxerga o 6.2 antes do primeiro uso.
