# Onde estamos — retomada de 2026-10-27

## Rodada atual — lote 3 validado localmente e publicado

Main anterior: `e2373c7`, lote 2. Trabalho do lote 3 na branch `codex/mvp-batch3-20261027`: política de identidade (`7a559bb`), autorização financeira transacional (`6608722`), fechamento compartilhado/recuperável (`ae1ed91`), extração da tela financeira (`f5b6117`) e integração nos roots/APIs/E2E.

**Validado nesta entrega:** 518 PASS/0 SKIP em 63 arquivos, incluindo 65 PostgreSQL; arquitetura 19 PASS, TypeScript, lint, build, `worker:communication:check` e **7 Playwright E2E PASS** (incluindo os dois cenários novos em `tests/e2e/closing-recovery.spec.ts` com verificação SQL e revogação de sessão). Conferir Git/Actions do SHA publicado na `main` para o resultado remoto do CI. Prévia FIN-B e matriz completa do fechamento continuam pendentes; UI-05.FINAL e UI-06.FINAL não estão concluídas.

A fila registra 61 pacotes, 11 com validação local, e aponta o próximo lote independente (`FIN-B`, `UI-03.A`, `ARC-00.B`). Não inferir percentual de produto ou piloto pronto desses números.

## Já integrado e publicado antes deste plano

`main` e `origin/main`: **ee09ad4**. CI remoto dessa base confirmado success na retomada. Foram entregues WP-001..006/REM-001E: seis módulos, fundação compartilhada, transações Serializable, recibos/Outbox e consumidor com leases. O acabamento posterior tipou os contratos dos seis módulos, nomeou operações de catálogo, levou queries da agenda para aplicação e separou classificação de retenção da persistência. Há quatro E2E iniciais de autenticação/isolamento/acessibilidade; não cobrem todas as jornadas.

## Nova rodada de finalização

Branch: `codex/mvp-specs-20261027`. Specs/helper no commit `e5c7086`. Primeiro lote integrado nesta branch: CID-A `e81f0cf`, UI-00.B `28e8a59`, FIN-A `befb128`. Lote 1 publicado no merge `b9db760`, com cinco jobs remotos aprovados. Lote 2 na branch `codex/mvp-batch2-20261027`; conferir publicação/CI pelo SHA no GitHub.

Foram escritas **23 specs** e uma fila de **61 tarefas/pacotes**. Cada pacote pode ter microfatias; esses números não medem percentual do produto pronto. Contratos de integração, ownership, decisões, prompts e ordem de paralelismo estão no [plano mestre](README.md) e na [fila](WORK-QUEUE.json).

| Spec/frente | Estado de implementação desta rodada | Falta |
| --- | --- | --- |
| ARC-00 contrato transacional | **A implementada e validada** | B/C: runner compatível e prova PG antes dos módulos consumidores |
| ARC-01 financeiro | Especificada, não iniciada | Tirar orquestração dos adapters preservando centavos/replay/atomicidade |
| ARC-02 agenda | Especificada, não iniciada | Casos de uso/ports de dados, disponibilidade/estado e replay público |
| ARC-03 identidade/catálogo/clientes | Especificada, não iniciada | Extração por subpacote, sem regras em persistência |
| ARC-04 comunicação | Especificada, não iniciada | Planejamento/elegibilidade na aplicação, locks/fencing na infra |
| ARC-05 integração arquitetural | Especificada, não iniciada | Sentinelas adicionais, legado e revisão por módulo |
| CORE-01 identidade/prontidão | **CID-A implementada e validada** | CID-B/C: revogação em todas as operações, abuso e checklist coerente |
| CORE-02 tempo/caixa | **TMP-A implementada e validada** | Fonte/fuso/legado após D-01, integração por módulo; caixa expandido após D-02 |
| CORE-03 financeiro/leituras | **FIN-A implementada e validada** | Prévia autoritativa, movimentos/estorno e corte coerente |
| CORE-04 agenda/CRM | Especificada, não iniciada | Resumo por grant, autorização e mensagens revalidadas no envio |
| UI-00.A intenção de comando | **Implementada; integrada no repasse e logout** | Consumidores de fechamento e demais comandos; não conclui IMP-02 inteiro |
| UI-00 fundação restante | **A/B/C implementadas; sessão/logout/repasse integrados** | Adoção nas demais jornadas e suas provas E2E/SQL |
| UI-01 conta/onboarding/catálogo | Especificada, não iniciada | Extrair responsabilidades e corrigir retomada/prontidão |
| UI-02 reserva/gestão pública | Especificada, não iniciada | Confirmação com grant, resumo e gestão recuperável |
| UI-03 agenda gestora/dashboard | Especificada, não iniciada | Views/controllers/clients, estados e operações |
| UI-04 portal profissional | Especificada, não iniciada | Composição e autonomia própria com feedback correto |
| UI-05 fechamento comum | Especificada, não iniciada | Gestora/profissional com formulário, prévia e recibo compartilhados |
| UI-06 financeiro/caixa/repasses | **Parcial: client, leituras e repasse recuperável integrados** | Extração restante da view, despesas/estornos/caixa e demais aceites |
| UI-07 CRM/contato | Especificada, não iniciada | Elegibilidade, preview, estados e comunicação rastreável |
| OPS-01 dependências/CI | **CI ampliado nesta rodada** | Remediação de dependências continua pendente; CI não conclui toda OPS-01 |
| OPS-02 evidência/operação | Especificada, não iniciada | E2E-01..12, acessibilidade além do login, logs, lotes/paginação/medição |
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
