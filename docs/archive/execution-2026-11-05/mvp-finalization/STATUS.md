---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# Onde estamos — fechamento avançado em 2026-10-28

> **Retomada em 2026-11-05:** este documento preserva os marcos anteriores ao v3. Para estado operacional vigente, use [STATE](../../../execution/STATE.md), [HANDOFF](../../../execution/HANDOFF.md) e o [diagnóstico atual](../REPOSITORY-CLEANUP-2026-11-05.md). A contagem 39/61 abaixo não mede o MVP atual.

## Marco 8 publicado; levantamento de jornadas em revisão

**39/61 pacotes** validados localmente. Marco7 integrado em `1732f78`, [PR #4](https://github.com/florianothyago/fechou-app/pull/4), cinco jobs remotos aprovados no head `472506b`. Marco8: `b3968eb` conecta fornecedor/assistente/taxa no fechamento da gestora e prova a matriz base no navegador + banco real.

**Validação marco8:** 584 testes/0 SKIP, arquitetura21, tipos/build e 8 Playwright PASS. Lint sem erros (um aviso existente). A matriz R$230 = salão60 + fornecedora40 + executora115 + assistente15 foi conferida em centavos. Inativa e profissional de outro salão ausentes das opções; permissões administrativas permanecem restritas.

UI-05.FINAL continua parcial: próximas provas são desconto/zero, adicionais, sublocada, prévia superada e concorrência no navegador. Demais integrações, decisões temporais/caixa/recuperação e piloto seguem pendentes. Argon médio no terminal lateral atingiu quota; coordenador concluiu esta fatia diretamente. Marco8 já integrado em main `0a972fc` pelo PR5; cinco jobs remotos aprovados no head `648e0d7`, conforme entrega anterior.

**Levantamento atual:** [resíduos de UI, fluxos e acesso](../REFACTOR-AND-JOURNEYS-2026-10-28.md). Componentes extraídos ainda sem adoção nas telas antigas; limiter não injetado na fachada de identidade; recuperação produtiva incompleta. Proposta de sequência por jornada e comparação de biblioteca/serviço prontas documentadas, sem aprovação de fornecedor e sem mudança de código. A contagem39/61 não comprova integração de todos os mecanismos existentes.

[Estado operacional](../../../execution/STATE.md), [fila](WORK-QUEUE.json), [evidências](EVIDENCE.md), [processo econômico](DISPATCH.md).

---

## Registro anterior

# Onde estamos — retomada de 2026-10-28

## Marco 7 validado localmente; publicação e CI por SHA no Git

**39/61 pacotes** validados localmente. Somados ao marco 6: DEP-A/B, CI-A, QA-A, ENV-A, BKP-A e COM-A. Branch `codex/mvp-stream-batch7-20261027`, base `60c537e`. DEP-B `357291a`, CI-A `6e82a7f`; demais commits/evidências no STATE e na fila.

Validação desta retomada: **582 testes/0 SKIP**, arquitetura **21**, reporter **3**, tipos e build PASS; lint sem erros (um aviso); **7 browser PASS**. Audit de produção zero achados; Prisma CLI preservada em dependencies e instalação npm10 full/omit=dev ensaiada. CI remoto da base marco6 confirmado success; resultado do marco7 deve ser conferido pelo SHA publicado.

**Fechamento integral segue parcial:** UI-05.D acrescentou provas DOM mockadas; fornecedor/assistente/taxa ainda precisam ser conectados nas páginas reais e comprovados em browser+SQL. Próximo pacote é UI-05.FINAL, integração UI-I.5 por jornada. Demais integrações de telas/APIs, matriz QA e operação continuam na fila; decisões D-01..04 e ambiente/salão/termos comerciais continuam pendentes.

Durante o marco, commits são o registro imediato; consolidação dos cinco documentos acontece ao fechar marco/sessão. [Processo vigente](DISPATCH.md), [estado operacional](../../../execution/STATE.md), [fila](WORK-QUEUE.json), [evidências](EVIDENCE.md).

---

## Registro histórico anterior — não é o cursor atual

# Onde estamos — retomada de 2026-10-27

## Rodada atual — marco 6 (stream contínuo) validado localmente e publicado

Main anterior: `876922c`, marco 5. Trabalho do marco 6 na branch `codex/mvp-stream-batch6-20261027` (9 pacotes commitados atomicamente): extração transacional financeira `ARC-01` (`df2d186`), extração transacional da agenda `ARC-02` (`7534f02`), extração transacional de comunicação `ARC-04` (`af48360`), sentinelas arquiteturais e matriz dos 6 módulos `ARC-05` (`99855b1` + `1473c9f`), extração inicial de conta/onboarding/catálogo `UI-01.A` (`18ba241`), reserva pública `UI-02.A` (`4d67cb9`), portal profissional `UI-04.A` (`ba55ee4`), clientes/CRM `UI-07.A` (`2f2f6c1`), e observabilidade/backlog/runbook do worker de comunicação `OPS-A` (`9867677`).

**Validado nesta entrega:** 581 PASS/0 SKIP em 74 arquivos, incluindo 79 PostgreSQL; arquitetura 21 PASS (`ARCH-001..007`), TypeScript, lint, `worker:communication:check` e `check:plan` PASS. Conferir Git/Actions do SHA publicado na `main` para o resultado remoto do CI.

A fila registra 61 pacotes, **32 com validação local** (100% de `ARC-00..05` e 100% das extrações iniciais `UI-01.A..UI-07.A` concluídos), e aponta o próximo lote independente (`DEP-A`, `ENV-A`, `QA-A`). Não inferir percentual de produto ou piloto pronto desses números.

## Já integrado e publicado antes deste plano

`main` e `origin/main`: **ee09ad4**. CI remoto dessa base confirmado success na retomada. Foram entregues WP-001..006/REM-001E: seis módulos, fundação compartilhada, transações Serializable, recibos/Outbox e consumidor com leases. O acabamento posterior tipou os contratos dos seis módulos, nomeou operações de catálogo, levou queries da agenda para aplicação e separou classificação de retenção da persistência. Há quatro E2E iniciais de autenticação/isolamento/acessibilidade; não cobrem todas as jornadas.

## Nova rodada de finalização

Branch: `codex/mvp-specs-20261027`. Specs/helper no commit `e5c7086`. Primeiro lote integrado nesta branch: CID-A `e81f0cf`, UI-00.B `28e8a59`, FIN-A `befb128`. Lote 1 publicado no merge `b9db760`, com cinco jobs remotos aprovados. Lote 2 na branch `codex/mvp-batch2-20261027`; conferir publicação/CI pelo SHA no GitHub.

Foram escritas **23 specs** e uma fila de **61 tarefas/pacotes**. Cada pacote pode ter microfatias; esses números não medem percentual do produto pronto. Contratos de integração, ownership, decisões, prompts e ordem de paralelismo estão no [plano mestre](README.md) e na [fila](WORK-QUEUE.json).

| Spec/frente | Estado de implementação desta rodada | Falta |
| --- | --- | --- |
| ARC-00 contrato transacional | **A/B/C implementadas e validadas em PostgreSQL** | Concluída nos 6 módulos (`ARC-01..05`) |
| ARC-01 financeiro | **Implementada e validada em PostgreSQL (`df2d186`)** | Consumo de movimentos em `API-I` / `UI-06.FINAL` |
| ARC-02 agenda | **Implementada e validada em PostgreSQL (`7534f02`)** | Consumo do resumo público em `API-I` / `UI-02.FINAL` |
| ARC-03 identidade/catálogo/clientes | **L/I/C implementadas e validadas em PostgreSQL** | Consumo nos endpoints finais (`API-I`) |
| ARC-04 comunicação | **Implementada e validada em PostgreSQL (`af48360`)** | Paginação/lotes em `OPS-B` |
| ARC-05 integração arquitetural | **Implementada e validada (`99855b1`, `ARCH-007` 21 PASS)** | Manter catraca verde nas integrações `API-I`/`UI-I` |
| CORE-01 identidade/prontidão | **CID-A/B/C implementadas e validadas** | CID-D: checklist coerente após fuso; recuperação com canal real após D-03 |
| CORE-02 tempo/caixa | **TMP-A implementada e validada** | Fonte/fuso/legado após D-01, integração por módulo; caixa expandido após D-02 |
| CORE-03 financeiro/leituras | **FIN-A/B/C/E implementadas e validadas** | FIN-D: corte coerente após D-01; wiring da rota `/api/financeiro/movimentos` em `API-I` |
| CORE-04 agenda/CRM | **AG-A, AG-B e CRM-A implementadas e validadas** | Wiring das rotas em `API-I` |
| UI-00.A intenção de comando | **Implementada; integrada no repasse, fechamento e logout** | Adoção nos demais comandos; não conclui IMP-02 inteiro |
| UI-00 fundação restante | **A/B/C implementadas; sessão/logout/repasse/fechamento integrados** | Adoção nas demais jornadas e suas provas E2E/SQL |
| UI-01 conta/onboarding/catálogo | **Parcial: UI-01.A extraída e validada (`18ba241`)** | `UI-01.FINAL` e integração nos roots (`UI-I`) |
| UI-02 reserva/gestão pública | **Parcial: UI-02.A extraída e validada (`4d67cb9`)** | `UI-02.FINAL` (comandos e gestão recuperável) e integração (`UI-I`) |
| UI-03 agenda gestora/dashboard | **Parcial: UI-03.A extraída e validada** | Comandos/operações e integração no wrapper (`UI-03.FINAL` / `UI-I`) |
| UI-04 portal profissional | **Parcial: UI-04.A extraída e validada (`ba55ee4`)** | `UI-04.FINAL` (ações do portal) e integração (`UI-I`) |
| UI-05 fechamento comum | **Parcial: A/B/C integradas e D com provas DOM** | Conectar fornecedor/assistente nos roots e completar matriz browser+SQL |
| UI-06 financeiro/caixa/repasses | **Parcial: client, leituras e repasse recuperável integrados** | Extração restante da view, despesas/estornos/caixa e demais aceites |
| UI-07 CRM/contato | **Parcial: UI-07.A extraída e validada (`2f2f6c1`)** | `UI-07.FINAL` (retenção/comunicação rastreável) e integração (`UI-I`) |
| OPS-01 dependências/CI | **CI ampliado nesta rodada** | `DEP-A`/`DEP-B`/`CI-A`: inventário e remediação de dependências |
| OPS-02 evidência/operação | **Parcial: OPS-A implementada e validada (`9867677`)** | `QA-A`/`QA-B` (E2E-01..12) e `OPS-B`/`OPS-C` (lotes/paginação/medição) |
| OPS-03 implantação no salão | Especificada, não iniciada | Ambiente/dados/restore/rollback/treinamento e operação real |
| OPS-04 primeiro cliente/receita | Especificada, não iniciada | Salão/termos/preço/aceite e recebimento conciliado |

## Revalidado no lote 2

- **478 testes PASS / 0 SKIP**, em 57 arquivos, incluindo **63 PostgreSQL**. TypeScript, lint e build PASS; arquitetura **19 PASS**.
- **5 Playwright E2E PASS**. Novo teste financeiro executa pagamento real, interrompe somente a resposta após commit, recarrega e retoma com a mesma chave/body. SQL verifica saldo de 6000→4000 centavos, um movimento de -2000 e recibo em centavos. Refresh posterior falho preserva a confirmação; logout limpa somente o escopo atual.
- TMP-A: 8 testes em processos UTC e São Paulo; UTC/Manaus/São Paulo, dia/ano, gaps/folds, anos 0000/0099 e offset histórico com segundos/milissegundos. Não escolhe fuso por salão nem migra legado.
- ARC-00.A: 8 testes de JSON/codec e verificações de tipos. Nenhum consumidor ou runner novo ativado. Round-trip (codificar, decodificar e recodificar) comprova estabilidade, sem provar que o primeiro encode reteve todo campo de domínio.
- UI-00.C: 14 testes do controller; sessão/logout: 10; financeiro: 5. Cobre falha de storage, troca de conta, requisição atrasada, desmontagem, múltiplas lanes (ações independentes), retry estável e confirmação sem refresh.
- PostgreSQL `127.0.0.1:55435/fechou_e2e`, versão16.15/container `82b4c29b7f62` conferidos. Sem banco remoto ou envio externo.
- Fila: 61 tarefas, **7 concluídas localmente**. Validador confere lote inicial e próximo lote, dependências, links e ownership; não infere percentual de produto pronto.

## Próximo lote independente

**ARC-00.B, CID-B e UI-06.A**, com ownership distinto. ARC-00.B implementa o runner (adaptador que executa a transação), CID-B valida identidade ativa nas operações e UI-06.A continua a separação das leituras/tela financeira. Integração/API/schema continuam em sequência. D-01..04 permanecem abertas e bloqueiam só as fatias dependentes.

A adoção dos controles em fechamento e demais operações continua pendente. ARC-00.B/C são necessários antes da extração transacional dos módulos. O lote não decide fuso/legado, caixa expandido, salão/ambiente ou termos comerciais e não declara MVP pronto.
