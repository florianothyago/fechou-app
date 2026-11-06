---
id: BE-02
status: specified
date: 2026-10-29
marco: M2
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-02 — Agenda e balcão

Resultado: a agenda aceita tudo que as telas do balcão, da gestora e da profissional fazem no lab: chegada, início, encaixe, profissional marcando na própria agenda, "não compareceu" com desfazer, remarcar com troca de profissional, rotina do dia e semana. Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[agenda](../../../modules/agenda.md) § Extensão v3; [Business-Rules](../../../product/Business-Rules.md) `BR-AGE-007/010/012/015`; [API-CONTRACTS](../API-CONTRACTS.md) § Agenda e balcão; [CORE-04](../core/CORE-04-AGENDA-E-COMUNICACAO.md) (AG-TIME); casos de uso existentes em `src/modules/agenda/application/`.

## Tarefas e aceite

1. **AG-TIME — agenda no fuso do salão** (CORE-04). AC original.
2. **M2.BE-BALCAO — chegada, início, rotina do dia, semana:** `chegadaEm`, `iniciadoEm`, `/api/agenda/[id]/chegada`, `/iniciar`, `/api/agenda/hoje`, `/api/agenda/semana`; eventos `atendimento.chegada` e `atendimento.iniciado`. AC: chegada idempotente; iniciar só de `agendado`; "Na espera" ordena por chegada e traz minutos de espera; semana sem valores; recepcionista e profissional (só a própria) autorizadas.
3. **M2.BE-PRO — profissional opera a própria agenda:** `POST /api/agenda` por `R` na própria agenda com cliente existente ou nova; `/api/profissional/clientes`; "não compareceu" por `R` (próprio, não fechado) e desfazer por `G`. AC: agenda de outra `403`; mesma concorrência da reserva (`Serializable`, `409`); busca retorna só `{id,nome,telefone,visitas}`; desfazer volta ao estado anterior e registra quem.
4. **M2.BE-REMARCAR — troca de profissional:** `profissionalId?` em `reagendar`, exige habilitação (`catalogo`, entregue em M3.BE-VITRINE; até lá, validar que a profissional faz o serviço pelo histórico de réguas) e horário livre. AC: profissional não habilitada `400 PROFISSIONAL_NAO_HABILITADA`; evento `agendamento.alterado` com a nova profissional.

## Testes focais
Casos de uso novos em `src/modules/agenda/application/**/__tests__`, rotas novas com papéis. Concorrência PostgreSQL no fechamento do marco.

## Não escopo
Reserva pública, lista de espera e cancelamento pelo link (BE-03); fechamento (BE-04).
