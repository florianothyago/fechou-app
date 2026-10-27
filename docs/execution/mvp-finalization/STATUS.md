# Onde estamos — retomada de 2026-10-27

## Já integrado e publicado antes deste plano

`main` e `origin/main`: **ee09ad4**. CI remoto dessa base confirmado success na retomada. Foram entregues WP-001..006/REM-001E: seis módulos, fundação compartilhada, transações Serializable, recibos/Outbox e consumidor com leases. O acabamento posterior tipou os contratos dos seis módulos, nomeou operações de catálogo, levou queries da agenda para aplicação e separou classificação de retenção da persistência. Há quatro E2E iniciais de autenticação/isolamento/acessibilidade; não cobrem todas as jornadas.

## Nova rodada de finalização

Branch: `codex/mvp-specs-20261027`. Specs/helper no commit `e5c7086`. Primeiro lote integrado nesta branch: CID-A `e81f0cf`, UI-00.B `28e8a59`, FIN-A `befb128`. Publicação e CI remoto devem ser conferidos pelo SHA no GitHub.

Foram escritas **23 specs** e uma fila de **61 tarefas/pacotes**. Cada pacote pode ter microfatias; esses números não medem percentual do produto pronto. Contratos de integração, ownership, decisões, prompts e ordem de paralelismo estão no [plano mestre](README.md) e na [fila](WORK-QUEUE.json).

| Spec/frente | Estado de implementação desta rodada | Falta |
| --- | --- | --- |
| ARC-00 contrato transacional | Especificada, não iniciada | Ports Tx/codec, runner compatível e prova PG |
| ARC-01 financeiro | Especificada, não iniciada | Tirar orquestração dos adapters preservando centavos/replay/atomicidade |
| ARC-02 agenda | Especificada, não iniciada | Casos de uso/ports de dados, disponibilidade/estado e replay público |
| ARC-03 identidade/catálogo/clientes | Especificada, não iniciada | Extração por subpacote, sem regras em persistência |
| ARC-04 comunicação | Especificada, não iniciada | Planejamento/elegibilidade na aplicação, locks/fencing na infra |
| ARC-05 integração arquitetural | Especificada, não iniciada | Sentinelas adicionais, legado e revisão por módulo |
| CORE-01 identidade/prontidão | **CID-A implementada e validada** | CID-B/C: revogação em todas as operações, abuso e checklist coerente |
| CORE-02 tempo/caixa | Especificada, não iniciada | Helpers/regressões; fonte/fuso/legado após D-01; caixa expandido após D-02 |
| CORE-03 financeiro/leituras | **FIN-A implementada e validada** | Prévia autoritativa, movimentos/estorno e corte coerente |
| CORE-04 agenda/CRM | Especificada, não iniciada | Resumo por grant, autorização e mensagens revalidadas no envio |
| UI-00.A intenção de comando | **Implementada e validada localmente** | Integrar nas telas e logout em UI-00.C/jornadas; provar UI+SQL |
| UI-00 fundação restante | **A e B implementadas e validadas** | C: controllers React, scope e wiring nas jornadas |
| UI-01 conta/onboarding/catálogo | Especificada, não iniciada | Extrair responsabilidades e corrigir retomada/prontidão |
| UI-02 reserva/gestão pública | Especificada, não iniciada | Confirmação com grant, resumo e gestão recuperável |
| UI-03 agenda gestora/dashboard | Especificada, não iniciada | Views/controllers/clients, estados e operações |
| UI-04 portal profissional | Especificada, não iniciada | Composição e autonomia própria com feedback correto |
| UI-05 fechamento comum | Especificada, não iniciada | Gestora/profissional com formulário, prévia e recibo compartilhados |
| UI-06 financeiro/caixa/repasses | Especificada, não iniciada | Leituras verdadeiras, intenção estável, despesas/estornos/caixa |
| UI-07 CRM/contato | Especificada, não iniciada | Elegibilidade, preview, estados e comunicação rastreável |
| OPS-01 dependências/CI | **CI ampliado nesta rodada** | Remediação de dependências continua pendente; CI não conclui toda OPS-01 |
| OPS-02 evidência/operação | Especificada, não iniciada | E2E-01..12, acessibilidade além do login, logs, lotes/paginação/medição |
| OPS-03 implantação no salão | Especificada, não iniciada | Ambiente/dados/restore/rollback/treinamento e operação real |
| OPS-04 primeiro cliente/receita | Especificada, não iniciada | Salão/termos/preço/aceite e recebimento conciliado |

## Revalidado neste lote

- **434 testes PASS / 0 SKIP**, em 52 arquivos, incluindo **63 PostgreSQL**. TypeScript, lint e build PASS.
- Arquitetura: **19 PASS**, regras ARCH-001..006 e regressões. Teste deliberado de import Prisma em feature falhou como esperado e anotou o arquivo infrator; fixture removida e arquitetura novamente verde.
- **4 Playwright E2E PASS** na versão integrada, com PostgreSQL descartável e gateway externo desligado. São jornadas iniciais de autenticação/tenant/acessibilidade, não todas E2E-01..12.
- PostgreSQL `127.0.0.1:55435/fechou_e2e`, versão 16.15 e container `82b4c29b7f62` conferidos. CID-A testada contra identidade persistida/tenant/papel/inativação; FIN-A contra fechamento persistido, limite exclusivo, isolamento e reconciliação.
- `npm run check:plan`: 61 tarefas, **4 concluídas localmente** (UI-00.A/B, CID-A, FIN-A). Nenhum percentual de produto inferido.
- [CI e diagnóstico](CI.md): jobs separados de plano, arquitetura, qualidade, PostgreSQL e browser. Resultado remoto é por SHA; proteção da branch não foi alterada.

## Próximo lote independente

**TMP-A, ARC-00.A e UI-00.C**, com ownership distinto, podem avançar em paralelo. Integração/API/schema continuam coordenados em sequência. As quatro decisões em [DECISIONS](DECISIONS.md) continuam abertas e bloqueiam somente as fatias dependentes.

UI-00.A/B são fundação; as telas existentes ainda precisam consumir os helpers. CID-A não implementa revogação em todas as operações. FIN-A mantém a base civil existente e não decide fuso/legado nem caixa expandido. Salão, ambiente e termos comerciais continuam pendentes.
