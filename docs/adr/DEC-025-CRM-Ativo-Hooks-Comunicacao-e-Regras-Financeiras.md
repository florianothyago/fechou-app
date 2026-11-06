---
tags: [fechou, adr, dec-025, crm, comunicacao, webhooks, financeiro, gorjeta]
created: 2026-10-19
updated: 2026-10-19
status: vigente
---

# DEC-025 — CRM Ativo, Hooks de Comunicação e Regras de Gorjeta e Taxa Bruta

> **Objetivo deste documento:** Formalizar tecnicamente o 6º subdomínio (`comunicacao`), o motor de retenção inteligente no subdomínio `clientes`, os 4 hooks de eventos da agenda, a trava anti-spam e as regras financeiras definitivas de comissão sobre valor bruto e gorjeta 100% da executora.

---

## 1. Contexto e Problema
Para cumprir a visão de produto de 3 pilares ([`PRD.md`](../product/PRD.md)), o sistema precisa:
1. Reagir a eventos da agenda (confirmação, lembrete, alteração, conclusão) disparando mensagens sem acoplar o módulo `agenda` a APIs externas de WhatsApp;
2. Identificar clientes sumidas (ex.: 2 meses sem vir ou acima da média histórica individual) e permitir campanhas promocionais sem gerar spam;
3. Eliminar a ambiguidade existente no código legado sobre taxa de maquininha (`src/lib/calcFatias.ts`) e rateio de `valorGorjeta`.

---

## 2. Decisão Técnica

### 2.1. Subdomínio `comunicacao` Desacoplado + Outbox Pattern
- O módulo `comunicacao` (`src/modules/comunicacao/`) gerencia templates, fila/histórico de disparos (`MensagemDisparo`), campanhas (`CampanhaComunicacao`) e o adaptador `HttpWebhookMessagingGateway` + gerador de URL `wa.me`.
- **Resiliência (`RNF-REL-001`):** Quando `agenda` ou `financeiro` conclui uma transação, emite um evento para `comunicacao`. O disparo externo via Webhook roda em modo *best-effort* após o commit da transação principal: se o Webhook externo falhar ou der timeout, o registro em `MensagemDisparo` é gravado como `FALHOU` (com link `wa.me` pronto para contingência), **jamais revertendo o agendamento ou o fechamento de comanda**.

### 2.2. Motor de Retenção Inteligente (`clientes`) e Trava Anti-Spam (`BR-CRM-001..004`)
- **`RetentionPolicy.calcularCicloEsperado(datasVisitasFinalizadasUTC, defaultSalaoDias = 60)`:**
  - Se `datasVisitasFinalizadasUTC.length >= 2`: calcula a média aritmética (em dias) dos intervalos consecutivos entre atendimentos com `status === 'finalizado'`, limitada ao intervalo `[7, 180]` dias.
  - Caso contrário: retorna `defaultSalaoDias` (`60` dias por padrão).
- **Trava Anti-Spam (`MessageEligibilityPolicy`):** Rejeita enfileiramento de `REATIVACAO` ou `PROMOCAO` quando:
  1. `temAgendamentoFuturoAtivo === true` (`status IN ('agendado', 'em_atendimento')` com `dataHora >= hojeUTC`);
  2. `diasDesdeUltimoDisparoReativacaoOuPromocao < cooldownPromoDias` (default `15` dias);
  3. `cliente.optOutComunicacao === true || !cliente.ativo || !telefoneValido`.

### 2.3. Comissão sobre Valor Bruto e Gorjeta 100% da Executora (`financeiro`)
- **Valor Bruto (`BR-COM-012`):** `ComissionEngine` calcula as fatias A, B e C sobre o valor bruto de cada item. O arquivo legado `src/lib/calcFatias.ts` é removido.
- **Gorjeta (`BR-FIN-004`):** No fechamento de comanda (`POST /api/atendimentos/fechar`), se `valorGorjeta > 0`:
  - O valor da gorjeta não entra na divisão percentual A/B/C do salão;
  - `100%` de `valorGorjeta` é somado ao incremento de `SaldoProfissional.saldoAPagar` da profissional executora principal (`agendamento.profissionalId`) e registrado em `Pagamento.valorGorjeta` e no `Ledger`.

---

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Verificar sempre `MessageEligibilityPolicy` antes de criar disparos do tipo `REATIVACAO` ou `PROMOCAO`.
- **DO:** Capturar erros de rede no `HttpWebhookMessagingGateway` e traduzi-los em `{ status: 'FALHOU', erro: message }`, nunca deixando exceções de rede escaparem para o caso de uso da agenda/financeiro.
- **DON'T:** Nunca aplicar `cooldown` de 15 dias sobre os 4 hooks transacionais da agenda (`CONFIRMACAO`, `LEMBRETE`, `ALTERACAO`, `POS_ATENDIMENTO`).
- **DON'T:** Nunca reintroduzir desconto de taxa de maquininha sobre a comissão da profissional sem nova ADR aprovada.


## Emenda de execução DA-01.A — 2026-10-19

A aprovação posterior do Thyago antecipa `DomainEventOutbox` e `IdempotentOperation` para REM-001E. Negócio, recibo e evento persistem atomicamente; falha local impede commit. Worker e integração externa ficam WP-006, sempre após commit; falha externa não reverte negócio. `MensagemDisparo` é registro do consumidor, separado da Outbox genérica. Exemplos anteriores de emissão só em memória e chave de alteração baseada apenas no horário são históricos e substituídos por identidade estável de operação/ocorrência. Eventos e recibos não recebem TTL universal; política de validade da comunicação pertence ao consumidor. Valores monetários nos JSON são centavos BRL, preservados pelo adaptador. Contrato e provas: `docs/specs/transactions/REM-001E.md` e `tests/integration/outbox.test.ts`.
