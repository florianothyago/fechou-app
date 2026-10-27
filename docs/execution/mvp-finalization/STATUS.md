# Onde estamos — retomada de 2026-10-27

## Já integrado e publicado antes deste plano

`main` e `origin/main`: **ee09ad4**. CI remoto dessa base confirmado success na retomada. Foram entregues WP-001..006/REM-001E: seis módulos, fundação compartilhada, transações Serializable, recibos/Outbox e consumidor com leases. O acabamento posterior tipou os contratos dos seis módulos, nomeou operações de catálogo, levou queries da agenda para aplicação e separou classificação de retenção da persistência. Há quatro E2E iniciais de autenticação/isolamento/acessibilidade; não cobrem todas as jornadas.

## Nova rodada de finalização

Branch: `codex/mvp-specs-20261027`. Conteúdo desta rodada ainda **local, sem commit/push**, separado da main publicada.

Foram escritas **23 specs** e uma fila de **61 tarefas/pacotes**. Cada pacote pode ter microfatias; esses números não medem percentual do produto pronto. Contratos de integração, ownership, decisões, prompts e ordem de paralelismo estão no [plano mestre](README.md) e na [fila](WORK-QUEUE.json).

| Spec/frente | Estado de implementação desta rodada | Falta |
| --- | --- | --- |
| ARC-00 contrato transacional | Especificada, não iniciada | Ports Tx/codec, runner compatível e prova PG |
| ARC-01 financeiro | Especificada, não iniciada | Tirar orquestração dos adapters preservando centavos/replay/atomicidade |
| ARC-02 agenda | Especificada, não iniciada | Casos de uso/ports de dados, disponibilidade/estado e replay público |
| ARC-03 identidade/catálogo/clientes | Especificada, não iniciada | Extração por subpacote, sem regras em persistência |
| ARC-04 comunicação | Especificada, não iniciada | Planejamento/elegibilidade na aplicação, locks/fencing na infra |
| ARC-05 integração arquitetural | Especificada, não iniciada | Sentinelas adicionais, legado e revisão por módulo |
| CORE-01 identidade/prontidão | Especificada, não iniciada | salonId autenticado, revogação de ator, abuso e checklist coerente |
| CORE-02 tempo/caixa | Especificada, não iniciada | Helpers/regressões; fonte/fuso/legado após D-01; caixa expandido após D-02 |
| CORE-03 financeiro/leituras | Especificada, não iniciada | Sete dias, prévia autoritativa, movimentos/estorno e corte coerente |
| CORE-04 agenda/CRM | Especificada, não iniciada | Resumo por grant, autorização e mensagens revalidadas no envio |
| UI-00.A intenção de comando | **Implementada e validada localmente** | Integrar nas telas e logout em UI-00.C/jornadas; provar UI+SQL |
| UI-00 fundação restante | Parcial somente por A | HTTP/read states, controllers React e scope autenticado |
| UI-01 conta/onboarding/catálogo | Especificada, não iniciada | Extrair responsabilidades e corrigir retomada/prontidão |
| UI-02 reserva/gestão pública | Especificada, não iniciada | Confirmação com grant, resumo e gestão recuperável |
| UI-03 agenda gestora/dashboard | Especificada, não iniciada | Views/controllers/clients, estados e operações |
| UI-04 portal profissional | Especificada, não iniciada | Composição e autonomia própria com feedback correto |
| UI-05 fechamento comum | Especificada, não iniciada | Gestora/profissional com formulário, prévia e recibo compartilhados |
| UI-06 financeiro/caixa/repasses | Especificada, não iniciada | Leituras verdadeiras, intenção estável, despesas/estornos/caixa |
| UI-07 CRM/contato | Especificada, não iniciada | Elegibilidade, preview, estados e comunicação rastreável |
| OPS-01 dependências/CI | Especificada, não iniciada | Tratar audit atual e ampliar CI E2E; CI básico já existe |
| OPS-02 evidência/operação | Especificada, não iniciada | E2E-01..12, acessibilidade além do login, logs, lotes/paginação/medição |
| OPS-03 implantação no salão | Especificada, não iniciada | Ambiente/dados/restore/rollback/treinamento e operação real |
| OPS-04 primeiro cliente/receita | Especificada, não iniciada | Salão/termos/preço/aceite e recebimento conciliado |

## Revalidado agora

- **391 testes PASS / 0 SKIP**, incluindo **61 PostgreSQL**, em 46 arquivos. Os 16 testes adicionais são do helper UI-00.A.
- Testes focais: UI-00.A 16 PASS e arquitetura 17 PASS. TypeScript PASS.
- Destino de PG verificado: `127.0.0.1:55435/fechou_e2e`, PostgreSQL 16.15, container `82b4c29b7f62`; sem banco remoto ou envio real.
- `node scripts/validate-mvp-plan.mjs`: fila acíclica, referências/links e primeiro lote sem colisão de paths. `git diff --check`: PASS.
- CI remoto verde é da **base publicada**, não desta branch com helper/specs ainda não commitados. Não foi repetido E2E completo nem declarado MVP pronto nesta retomada.

## Próximo lote pronto para paralelizar

1. **CID-A:** expor salonId e identidade confiável para escopo da UI.
2. **UI-00.B:** transporte tipado e estados de leitura sem zero falso.
3. **FIN-A:** corrigir período semanal e série por data ISO.

Os três têm arquivos distintos e não dependem de D-01..04. Outras tarefas independentes estão listadas pelo validador. Continuam pendentes as decisões de fuso/legado, caixa expandido, recuperação produtiva e eventual política pública; salão piloto, ambiente e termos comerciais também não foram confirmados. Isso bloqueia somente as fatias dependentes.
